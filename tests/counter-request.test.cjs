'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {counterRequest}=require('../server/counter-request.cjs');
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
  async function login(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const response=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store});
    return response.cookie.split(';')[0];
  }
  const admin=await login('admin'), student=await login('celia');
  async function call(method,cookie,body,source=origin) {
    const request=new Request(origin+'/campus/mostrador/api',{
      method,headers:{host:'127.0.0.1:3000',origin:source,'content-type':'application/json','x-tq-peer-address':'127.0.0.1',cookie},
      body:body===undefined?undefined:JSON.stringify(body)
    });
    const response=await counterRequest(request,store);
    return {status:response.status,body:await response.json()};
  }
  return {call,training,admin,student,store};
}

test('el mostrador de demostración conserva su ficha y respeta que Personas la retire',async()=>{
  const {call,admin,student}=await setup();
  const {procedures}= (await call('GET',student)).body;
  assert.equal(procedures.length,1);
  const demo=procedures[0];
  assert.equal(demo.title,'Relevo de turno en tienda');
  assert.equal(demo.steps.length,3);
  assert.equal((await call('GET','')).status,401);
  assert.equal((await call('PUT',student,{id:demo.id,status:'archived',expectedVersion:demo.version})).status,403);
  assert.equal((await call('PUT',admin,{id:demo.id,status:'archived',expectedVersion:demo.version},'https://otro.example')).status,403);
  const archive={id:demo.id,status:'archived',expectedVersion:demo.version};
  assert.equal((await call('PUT',admin,archive)).body.procedure.version,demo.version+1);
  assert.equal((await call('PUT',admin,archive)).body.procedure.version,demo.version+1);
  assert.deepEqual((await call('GET',student)).body.procedures,[]);
  assert.equal((await call('GET',admin)).body.procedures.length,1);
});

test('la tienda ve solo la versión publicada: reintentos, borrador, publicación, concurrencia y reapertura',async()=>{
  const {call,admin,student}=await setup();
  const draft={id:randomUUID(),title:'Reserva intertienda',keywords:['reserva','Reserva'],steps:['Localiza la pieza.','Comprueba el destino.'],status:'draft',video:null};
  const view=async ()=>(await call('GET',student)).body.procedures.find(p=>p.id===draft.id);
  assert.equal((await call('POST',student,draft)).status,403);
  assert.equal((await call('POST',admin,{...draft,steps:['']})).status,400);
  const create=(await call('POST',admin,draft)).body.procedure;
  assert.equal(create.version,1);
  assert.equal(create.keywords.length,1);
  assert.deepEqual((await call('POST',admin,draft)).body.procedure,create);
  assert.equal(await view(),undefined);
  const publish={...draft,status:'published',expectedVersion:1};
  const live=(await call('PUT',admin,publish)).body.procedure;
  assert.equal(live.version,2);
  assert.deepEqual(await view(),live);
  assert.deepEqual((await call('PUT',admin,publish)).body.procedure,live);
  const revised={...publish,expectedVersion:2,steps:['Abre la reserva.','Comprueba el origen y el destino.']};
  assert.equal((await call('PUT',admin,revised)).body.procedure.version,3);
  assert.equal((await call('PUT',admin,{...publish,title:'Cambio atrasado'})).status,409);
  assert.equal((await call('PUT',admin,{...revised,status:'draft',expectedVersion:3})).status,409);
  assert.deepEqual((await view()).steps,revised.steps);
  assert.equal((await call('PUT',admin,{id:draft.id,status:'archived',expectedVersion:3})).body.procedure.version,4);
  assert.equal(await view(),undefined);
  assert.equal((await call('PUT',admin,{...revised,expectedVersion:4})).body.procedure.status,'published');
});

test('los saltos de vídeo respetan acceso, visibilidad, origen y posición original',async()=>{
  const {call,admin,student,training,store}=await setup();
  const course=await training('POST',['courses'],{title:'Venta en efectivo',contentUrl:'https://example.test/venta.mp4'});
  const materials=['courses',course.id,'materials'];
  const guide=await training('POST',materials,{kind:'text',title:'Guía',text:'Lee los pasos.'});
  const clip=await training('POST',materials,{kind:'link',title:'Cobro',href:'https://youtu.be/abcd1234ABC'});
  const link={courseId:course.id,materialId:clip.id,seconds:32};
  const body={id:randomUUID(),title:'Cobrar una venta',steps:['Verifica el total.'],status:'published',video:link};
  const ref=async ()=>(await call('GET',student)).body.procedures.find(p=>p.id===body.id).video;
  assert.equal((await call('POST',admin,{...body,video:{...link,seconds:-5}})).status,400);
  assert.equal((await call('POST',admin,{...body,video:{...link,materialId:guide.id}})).status,400);
  assert.equal((await call('POST',admin,body)).status,200);
  assert.deepEqual(await ref(),link);
  await training('PUT',[...materials,clip.id],{hidden:true});
  assert.equal(await ref(),null);
  assert.equal((await call('PUT',admin,{...body,expectedVersion:1})).status,400);
  const legacy={courseId:course.id,materialId:'@principal',seconds:10};
  assert.equal((await call('PUT',admin,{...body,video:legacy,expectedVersion:1})).status,200);
  assert.deepEqual(await ref(),legacy);
  await training('PUT',['courses',course.id],{active:false});
  assert.equal(await ref(),null);
  await training('PUT',['courses',course.id],{active:true,contentUrl:'https://example.test/otro.mp4'});
  assert.equal(await ref(),null);
  store.update('training',null,state=>{state.people.find(p=>p.id==='celia').active=false;});
  assert.equal((await call('GET',student)).status,401);
});

test('el mostrador de empresa empieza sin procedimientos de demostración',async()=>{
  const {call,store}=await setup();
  process.env.TQ_DEMO='0';
  process.env.TQ_ADMIN_EMAIL='personas@example.test';
  process.env.TQ_ADMIN_PASSWORD='Inicial-empresa-pruebas!';
  const request={remoteAddress:'127.0.0.1',headers:new Headers()};
  const logged=await handleAuth({method:'POST',parts:['login'],request,store,body:{
    email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD
  }});
  assert.deepEqual((await call('GET',logged.cookie.split(';')[0])).body,{procedures:[]});
});
