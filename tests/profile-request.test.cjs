'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {profileRequest} = require('../server/profile-request.cjs');
const {handleAuth} = require('../server/auth.cjs');
const {handleTraining} = require('../server/training.cjs');
const {encode,decode} = require('../server/campus-records.cjs');

test('el editor guarda y recupera el avatar en su propia ruta con la sesión del campus',async()=>{
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const rows=new Map();
  const store={
    read:(section,initial)=>rows.has(section)?decode(rows.get(section)):structuredClone(initial),
    update(section,initial,fn) {
      const state=this.read(section,initial);
      const result=fn(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  const origin='http://127.0.0.1:3000';
  async function login(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store});
    return result.cookie.split(';')[0];
  }
  function call(method,cookie,image,extraHeaders={}) {
    const request=new Request('http://localhost:3000/campus/cuenta/imagen',{
      method,headers:{host:'127.0.0.1:3000',origin,'x-tq-peer-address':'127.0.0.1','content-type':'application/json',cookie,...extraHeaders},
      body:method==='PUT'?JSON.stringify({image}):undefined
    });
    return profileRequest(request,store);
  }
  const firstLogin=await login('celia');
  const adminLogin=await login('admin');
  const avatar={kind:'avatar',seed:933445,style:'woman'};
  assert.equal((await call('PUT','',avatar)).status,401);
  assert.equal((await call('PUT',firstLogin,avatar,{origin:'https://otro.example'})).status,403);
  const saved=await call('PUT',firstLogin,avatar);
  assert.equal(saved.status,200);
  assert.deepEqual(await saved.json(),{image:avatar});
  const restored=await call('GET',await login('celia'));
  assert.match(restored.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await restored.json(),{image:avatar});
  assert.deepEqual(await (await call('GET',adminLogin)).json(),{image:null});
  const adminAvatar={kind:'avatar',seed:1367,style:'man'};
  assert.deepEqual(await (await call('PUT',adminLogin,adminAvatar)).json(),{image:adminAvatar});
  assert.deepEqual(await handleTraining({method:'GET',parts:['profile'],actor:{id:'admin',role:'admin'},store}),{image:adminAvatar});
  assert.equal((await call('PUT',firstLogin,{...avatar,style:'inválido'})).status,400);
  assert.equal((await call('PUT',firstLogin,'x'.repeat(200000))).status,413);
  assert.deepEqual(await (await call('GET',firstLogin)).json(),{image:avatar});
  assert.deepEqual(await (await call('PUT',firstLogin,null)).json(),{image:null});
});
