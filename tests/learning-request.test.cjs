'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {progressRequest,lessonOrderRequest}=require('../server/learning-request.cjs');
const {courseLessonOrder}=require('../server/course-lessons.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {handleTraining}=require('../server/training.cjs');
const {encode,decode}=require('../server/campus-records.cjs');

async function setup() {
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const rows=new Map();
  const store={
    read:(section,initial)=>rows.has(section)?decode(rows.get(section)):structuredClone(initial),
    update(section,initial,change) {
      const state=this.read(section,initial);
      const result=change(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  const origin='http://127.0.0.1:3000';
  const training=(method,parts,body)=>handleTraining({method,parts,body,actor:{id:'personas',role:'admin'},store});
  const request={remoteAddress:'127.0.0.1',headers:new Headers()};
  async function login(profile) {
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store});
    return result.cookie.split(';')[0];
  }
  const [admin,employee,other]=await Promise.all(['admin','celia','marta'].map(login));
  async function call(path,method,cookie,body,source=origin) {
    const request=new Request(origin+'/campus/aprendizaje/'+path,{
      method,headers:{host:'127.0.0.1:3000',origin:source,'content-type':'application/json','x-tq-peer-address':'127.0.0.1',cookie},
      body:body===undefined?undefined:JSON.stringify(body)
    });
    const handler=path.split('?')[0]==='progreso'?progressRequest:lessonOrderRequest;
    const response=await handler(request,store);
    return {status:response.status,body:await response.json()};
  }
  const course=await training('POST',['courses'],{title:'Venta en efectivo',contentUrl:'https://example.test/venta.mp4',practiceKey:'gestion-equipos'});
  const publish=async (kind,fields)=>training('POST',['courses',course.id,'materials'],{kind,...fields});
  const link=await publish('link',{title:'Cobro',href:'https://example.test/efectivo.webm'});
  const text=await publish('text',{title:'Pasos',text:'Entrega el ticket.'});
  const video=await publish('link',{title:'Ejemplo',href:'https://youtu.be/abcd1234ABC'});
  return {call,course,training,publish,link,text,video,admin,employee,other,store};
}

test('la reproducción se recupera por persona y vídeo y respeta los permisos actuales del catálogo',async()=>{
  const {call,course,training,link,text,video,admin,employee,other}=await setup();
  const read=(cookie=employee)=>call('progreso','GET',cookie);
  const command={courseId:course.id,materialId:link.id,seconds:10.45,duration:154.6,completed:false,sessionId:randomUUID(),sequence:1,startedAt:Date.now()};
  const save=(patch={},cookie=employee)=>call('progreso','PUT',cookie,{...command,...patch});
  assert.equal((await read('')).status,401);
  assert.equal((await save({},admin)).status,403);
  assert.equal((await save({accountId:'celia'},other)).status,403);
  assert.deepEqual((await read(other)).body.items,[]);
  assert.equal((await call('progreso','PUT',employee,command,'https://otro.example')).status,403);
  assert.deepEqual((await read()).body,{items:[]});
  assert.deepEqual((await call('progreso?view=home','GET',employee)).body,{accountId:'celia',role:'employee',items:[]});
  assert.equal((await call('progreso?view=home','GET',admin)).status,403);
  const saved=await save({accountId:'celia',personId:'marta'});
  assert.equal(saved.status,200);
  assert.equal(saved.body.item.title,link.title);
  assert.equal(saved.body.item.seconds,10.45);
  assert.equal(Number.isFinite(Date.parse(saved.body.item.updatedAt)),true);
  assert.deepEqual((await read()).body.items,[saved.body.item]);
  assert.deepEqual((await read(other)).body.items,[]);
  assert.equal((await save({seconds:999})).status,400);
  assert.equal((await save({sequence:undefined})).status,400);
  assert.equal((await save({materialId:text.id})).status,404);
  assert.equal((await save({materialId:video.id})).status,404);
  const legacy=await save({materialId:'@principal',sourceHref:course.contentUrl});
  assert.equal(legacy.body.item.title,'Material principal');
  await training('PUT',['courses',course.id],{contentUrl:'https://example.test/venta-actualizada.mp4'});
  assert.deepEqual((await read()).body.items,[saved.body.item]);
  assert.equal((await save({materialId:'@principal',sourceHref:course.contentUrl})).status,409);
  await training('PUT',['courses',course.id,'materials',link.id],{hidden:true});
  assert.equal((await save()).status,404);
  assert.deepEqual((await read()).body.items,[]);
  await training('PUT',['courses',course.id,'materials',link.id],{hidden:false});
  await training('PUT',['courses',course.id],{active:false});
  assert.deepEqual((await read()).body.items,[]);
  assert.equal((await save()).status,404);
});

test('una pausa atrasada, repetida o de una pestaña antigua no pisa el progreso ni una finalización',async()=>{
  const {call,course,employee}=await setup();
  const start=Date.now()-50;
  const command={courseId:course.id,materialId:'@principal',seconds:31.2,duration:125.7,completed:false,sessionId:randomUUID(),sequence:3,startedAt:start};
  const save=async patch=>(await call('progreso','PUT',employee,{...command,...patch})).body.item;
  const current=await save({});
  assert.deepEqual(await save({seconds:8.5,sequence:1}),current);
  assert.deepEqual(await save({}),current);
  const seeking=await save({seconds:4.7,sequence:4});
  assert.equal(seeking.seconds,4.7);
  const following={sessionId:randomUUID(),startedAt:start+10};
  const ended=await save({...following,completed:true,seconds:125.7,sequence:2});
  assert.equal(ended.completed,true);
  assert.deepEqual(await save({seconds:44,sequence:7}),ended);
  assert.deepEqual(await save({...following,seconds:43,sequence:1}),ended);
});

test('Personas ordena el material existente, reintenta sin duplicar movimientos y conserva cambios concurrentes',async()=>{
  const {call,course,link,text,video,training,publish,admin,employee,store}=await setup();
  const initial=['@principal',link.id,text.id,video.id,'@practica'];
  const courseId=course.id;
  const read=()=>call('orden?courseId='+courseId,'GET',admin);
  const move=(materialId,direction,expectedOrder,cookie=admin)=>call('orden','PATCH',cookie,{courseId,materialId,direction,expectedOrder});
  assert.deepEqual((await read()).body.order,initial);
  assert.equal((await move(text.id,'up',initial,employee)).status,403);
  assert.equal((await move(text.id,'left',initial)).status,400);
  assert.equal((await move('perdido','up',initial)).status,404);
  const first=['@principal',text.id,link.id,video.id,'@practica'];
  assert.deepEqual((await move(text.id,'up',initial)).body.order,first);
  assert.deepEqual((await move(text.id,'up',initial)).body.order,first);
  assert.equal((await move(video.id,'down',initial)).status,409);
  const second=await publish('text',{title:'Revisión',text:'Revisa los importes.'});
  assert.deepEqual((await read()).body.order,[...first,second.id]);
  store.update('training',null,state=>{
    state.courses.find(c=>c.id===courseId).lessonGroups=[{title:'Cierre',ids:[link.id,'@practica']}];
  });
  const groupedMove=await move('@practica','up',[...first,second.id]);
  assert.deepEqual(groupedMove.body.order,['@principal',text.id,'@practica',video.id,link.id,second.id]);
  await training('PUT',['courses',courseId,'materials',text.id],{hidden:true});
  const {courses}=await handleTraining({method:'GET',parts:['snapshot'],actor:{role:'employee',id:'celia'},store});
  assert.equal(courseLessonOrder(courses.find(c=>c.id===courseId)).includes(text.id),false);
});
