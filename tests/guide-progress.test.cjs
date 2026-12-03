'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {createStore}=require('../server/supabase-store.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {guideProgressRequest}=require('../server/guide-progress-request.cjs');
const {guidePlateRequest}=require('../server/guide-plate-request.cjs');
const {plates}=require('../server/guide-plates.cjs');

async function fixture(t) {
  const savedEnv=['TQ_DEMO','TQ_DEMO_DATA','VERCEL'].map(key=>[key,process.env[key]]);
  t.after(()=>{
    for (const [key,value] of savedEnv) {
      if (value===undefined) delete process.env[key];
      else process.env[key]=value;
    }
  });
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  delete process.env.VERCEL;
  const sections=new Map(),key=row=>JSON.stringify([row.kind,row.parent,row.id]);
  const db=createStore(async(name,params)=>{
    const saved=sections.get(params.p_section);
    if (name==='tq_read') return structuredClone(saved || null);
    assert.equal(name,'tq_commit');
    if ((saved?.revision || 0)!==params.p_revision) return false;
    const rows=new Map((saved?.rows || []).map(row=>[key(row),row]));
    for (const row of params.p_removed) rows.delete(key(row));
    for (const row of params.p_changes) rows.set(key(row),structuredClone(row));
    sections.set(params.p_section,{revision:params.p_revision+1,rows:[...rows.values()],votes:0});
    return true;
  },()=> 'isolated');
  const origin='http://127.0.0.1:3100';
  const cookies=new Map();
  for (const profile of ['celia','marta','admin']) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store:db});
    cookies.set(profile,result.cookie.split(';')[0]);
  }
  function request(profile,url,body,source=origin) {
    return new Request(origin+url,{
      method:body?'PUT':'GET',headers:{host:'127.0.0.1:3100',origin:source,'content-type':'application/json',
        'x-tq-peer-address':'127.0.0.1',cookie:cookies.get(profile) || ''},
      body:body?JSON.stringify({accountId:profile,...body}):undefined
    });
  }
  async function call(profile,body,source) {
    const reply=await guideProgressRequest(request(profile,'/campus/guia/api',body,source),db);
    return {status:reply.status,headers:reply.headers,...await reply.json()};
  }
  const plate=(profile,id)=>guidePlateRequest(request(profile,'/campus/guia/laminas/'+encodeURIComponent(id)),id,db);
  return {call,plate,db};
}

test('el alumno y Personas conservan sus propias marcas y la API valida la cuenta en cada cambio',async t=>{
  const {call,db}=await fixture(t);
  const read={id:'primer-dia',field:'read',value:true,revision:0};
  assert.equal((await call(null)).status,401);
  assert.equal((await call('celia',read,'https://otro.example')).status,403);
  assert.equal((await call('celia',{...read,accountId:'marta'})).status,403);
  const initial=await call('celia');
  assert.deepEqual(initial.read,[]);
  assert.equal(initial.headers.get('cache-control'),'private, no-store');
  assert.deepEqual((await call('celia',read)).read,['primer-dia']);
  assert.deepEqual((await call('marta')).read,[]);
  assert.deepEqual((await call('admin',{...read,field:'saved'})).saved,['primer-dia']);
  assert.deepEqual((await call('celia')).saved,[]);
  await db.update('training',{},state=>{state.people.find(person=>person.id==='celia').active=false;});
  assert.equal((await call('celia')).status,401);
  assert.equal((await call('celia',read)).status,401);
});

test('las escrituras simultáneas de dos dispositivos se combinan y un reintento tardío no deshace otra decisión',async t=>{
  const {call}=await fixture(t);
  const action={id:'bienvenida',field:'read',value:true,revision:0};
  const draw=()=>call('celia',action);
  const [left,right,saved]=await Promise.all([draw(),draw(),call('celia',{...action,field:'saved'})]);
  assert.deepEqual([left.status,right.status,saved.status],[200,200,200]);
  const current=await call('celia');
  assert.equal(current.revision,2);
  assert.deepEqual(current.read,['bienvenida']);
  assert.deepEqual(current.saved,['bienvenida']);
  const remove={...action,revision:2,value:false};
  assert.equal((await call('celia',remove)).revision,3);
  assert.equal((await draw()).status,409);
  assert.equal((await call('celia',remove)).revision,3);
  assert.deepEqual((await call('celia')).read,[]);
  assert.deepEqual((await call('celia')).saved,['bienvenida']);
});

test('las marcas admiten identificadores estables y se mantiene un límite acotado por cuenta',async t=>{
  const {call,db}=await fixture(t);
  const read={id:'paso-1',field:'read',value:true,revision:0};
  for (const bad of [{field:'otro'},{id:'../guia'},{id:'a'.repeat(81)},{value:'false'},{revision:-1},{items:[]}]) {
    assert.equal((await call('celia',{...read,...bad})).status,400);
  }
  assert.equal((await call('celia',{...read,id:'a'.repeat(2500)})).status,413);
  await db.update('guide-progress:celia',{},state=>Object.assign(state,{
    read:Array.from({length:512},(_,i)=>'capitulo-'+i),saved:[],revision:512,changes:[]
  }));
  assert.equal((await call('celia',{...read,revision:512})).status,422);
  assert.equal((await call('celia',{...read,id:'capitulo-120',value:false,revision:512})).status,200);
  assert.equal((await call('celia',{...read,revision:513})).read.length,512);
});

test('las ilustraciones solo se sirven a cuentas activas, con imagen privada y un catálogo cerrado',async t=>{
  const {db,plate}=await fixture(t);
  const sharp=require('sharp');
  const sample=Object.keys(plates)[0];
  assert.equal((await plate(null,sample)).status,401);
  assert.equal((await plate('admin',sample)).status,200);
  for (const id of ['../auth.cjs','..%2fguide-content-request.cjs','toString','__proto__',sample+'.webp','no-existe']) {
    assert.equal((await plate('celia',id)).status,404);
  }
  for (const item of Object.values(plates)) {
    const response=await plate('celia',item.id);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store');
    assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
    assert.equal(response.headers.get('Content-Type'),'image/webp');
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.byteLength,Number(response.headers.get('Content-Length')));
    const meta=await sharp(bytes).metadata();
    assert.deepEqual([meta.format,meta.width,meta.height],['webp',item.width,item.height]);
  }
  await db.update('training',{},state=>{state.people.find(person=>person.id==='celia').active=false;});
  assert.equal((await plate('celia',sample)).status,401);
});
