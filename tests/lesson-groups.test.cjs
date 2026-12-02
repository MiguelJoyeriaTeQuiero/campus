'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {lessonGroupsRequest}=require('../server/lesson-groups.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {handleTraining}=require('../server/training.cjs');

test('agrupa materiales, protege ediciones simultáneas y omite lecciones ocultas para el alumno',async()=>{
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const rows=new Map();
  const store={
    read:(section,initial)=>structuredClone(rows.has(section)?rows.get(section):initial),
    update(section,initial,change){const state=this.read(section,initial);const result=change(state);rows.set(section,state);return result;}
  };
  const admin={id:'admin',role:'admin'}, employee={id:'celia',role:'employee'};
  const training=(method,parts,body,actor=admin)=>handleTraining({method,parts,body,actor,store});
  const course=await training('POST',['courses'],{title:'Venta en efectivo'});
  const materials=['courses',course.id,'materials'];
  const video=await training('POST',materials,{kind:'link',title:'Venta',href:'https://example.test/venta.mp4'});
  const guide=await training('POST',materials,{kind:'text',title:'Pasos',text:'Contenido de formación'});
  const login=await handleAuth({method:'POST',parts:['demo'],body:{profile:'admin'},request:{remoteAddress:'127.0.0.1',headers:new Headers()},store});
  const origin='http://127.0.0.1:3000';
  const save=(groups,previous)=>lessonGroupsRequest(new Request(origin+'/campus/aprendizaje/lecciones',{method:'PUT',
    headers:{origin,'content-type':'application/json',cookie:login.cookie.split(';')[0],'x-tq-peer-address':'127.0.0.1'},body:JSON.stringify({courseId:course.id,groups,previous})}),store);
  const groups=[{title:'Vender',ids:[video.id,guide.id]}];
  assert.equal((await save(groups,[])).status,200);
  assert.equal((await save(groups,[])).status,200);
  assert.equal((await save([],[])).status,409);
  assert.equal((await save([{title:'Repetidos',ids:[video.id,video.id]}],groups)).status,400);
  await training('PUT',[...materials,guide.id],{hidden:true});
  const visible=async()=>(await training('GET',['snapshot'],{},employee)).courses.find(c=>c.id===course.id).lessonGroups;
  assert.deepEqual(await visible(),[{title:'Vender',ids:[video.id]}]);
  await training('PUT',[...materials,video.id],{hidden:true});
  assert.deepEqual(await visible(),[]);
});
