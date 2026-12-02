'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {courseCoverRequest}=require('../server/course-cover-request.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {handleTraining}=require('../server/training.cjs');
const {encode,decode}=require('../server/campus-records.cjs');

// 24 × 8 JPEG, the landscape format used for course covers.
const cover='data:image/jpeg;base64,/9j/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCAAIABgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCFAWkEAB//2Q==';

test('Personas publica una portada por curso; el alumnado ve los cambios mientras tenga acceso al curso',async()=>{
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
  const admin={id:'admin',role:'admin'};
  async function login(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const response=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store});
    return response.cookie.split(';')[0];
  }
  function call(method,courseId,cookie,body,requestOrigin=origin) {
    const request=new Request(origin+'/campus/cursos/'+courseId+'/portada',{
      method,
      headers:{host:'127.0.0.1:3000',origin:requestOrigin,'x-tq-peer-address':'127.0.0.1','content-type':'application/json',cookie},
      body:body===undefined?undefined:JSON.stringify(body)
    });
    return courseCoverRequest(request,courseId,store);
  }
  function training(method,parts,body) {
    return handleTraining({method,parts,body,actor:admin,store});
  }
  const first=await training('POST',['courses'],{title:'Ventas en tienda'});
  const second=await training('POST',['courses'],{title:'Acogida al equipo'});
  const editor=await login('admin');
  const student=await login('celia');
  assert.deepEqual(await (await call('GET',first.id,student)).json(),{src:null});
  assert.equal((await call('GET',first.id,'')).status,401);
  assert.equal((await call('PUT',first.id,student,{src:cover})).status,403);
  assert.equal((await call('PUT',first.id,editor,{src:cover},'https://otro.example')).status,403);
  assert.equal((await call('PUT','curso-inexistente',editor,{src:cover})).status,404);

  const saved=await call('PUT',first.id,editor,{src:cover});
  assert.equal(saved.status,200);
  assert.deepEqual(await saved.json(),{src:cover});
  const visible=await call('GET',first.id,await login('celia'));
  assert.equal(visible.status,200);
  assert.deepEqual(await visible.json(),{src:cover});
  assert.match(visible.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await (await call('GET',second.id,student)).json(),{src:null});
  const catalog=await training('GET',['snapshot']);
  assert.equal(JSON.stringify(catalog.courses).includes(cover),false);

  for (const body of [{},{src:'data:image/jpeg;base64,SG9sYQ=='},{src:'data:image/png;base64,SG9sYQ=='}]) {
    assert.equal((await call('PUT',first.id,editor,body)).status,400);
  }
  assert.equal((await call('PUT',first.id,editor,{src:'x'.repeat(800000)})).status,413);
  assert.deepEqual(await (await call('GET',first.id,student)).json(),{src:cover});
  await training('PUT',['courses',first.id],{active:false});
  assert.equal((await call('GET',first.id,student)).status,404);
  assert.deepEqual(await (await call('GET',first.id,editor)).json(),{src:cover});
  assert.deepEqual(await (await call('PUT',first.id,editor,{src:null})).json(),{src:null});
  await training('PUT',['courses',first.id],{active:true});
  assert.deepEqual(await (await call('GET',first.id,student)).json(),{src:null});
});
