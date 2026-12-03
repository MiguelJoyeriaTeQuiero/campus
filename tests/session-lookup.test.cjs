'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,scryptSync}=require('node:crypto');
const {getActor,handleAuth}=require('../server/auth.cjs');
const {createStore}=require('../server/supabase-store.cjs');
const {encode}=require('../server/campus-records.cjs');
const {handleTraining}=require('../server/training.cjs');
const {actorRpc}=require('./helpers/actor-rpc.cjs');

test('el acceso por contraseña usa la cuenta de la operación que limita intentos y detecta su sustitución antes de emitir la sesión',async t=>{
  const previous=process.env.TQ_DEMO;
  t.after(()=>{if(previous===undefined) delete process.env.TQ_DEMO; else process.env.TQ_DEMO=previous;});
  process.env.TQ_DEMO='0';
  const email='personas@example.test', password='Contraseña de pruebas', salt='a'.repeat(32);
  const hash=salt+':'+scryptSync(password,salt,64).toString('hex');
  const state={ready:true,accounts:{[email]:{id:'p1',role:'admin',name:'Personas',email,hash}},attempts:{},sessions:{}};
  let updates=0, replaceBeforeIssue=false;
  const store={update(section,initial,change){
    assert.equal(section,'auth-v1');
    if (++updates===2 && replaceBeforeIssue) state.accounts[email]={...state.accounts[email],id:'otra'};
    return change(state);
  }};
  const request={remoteAddress:'127.0.0.1',headers:new Headers()};
  const login=()=>handleAuth({method:'POST',parts:['login'],request,store,body:{email,password}});
  const result=await login();
  assert.equal(updates,2);
  assert.equal(result.data.user.id,'p1');
  updates=0;
  replaceBeforeIssue=true;
  await assert.rejects(login(),{status:401});
  assert.equal(Object.keys(state.sessions).length,1);
});

function fixture(t, demo=false) {
  for (const key of ['TQ_DEMO','TQ_DEMO_DATA','TQ_LAN']) {
    const original=process.env[key];
    t.after(()=>{if(original===undefined) delete process.env[key];else process.env[key]=original;});
  }
  process.env.TQ_DEMO=demo?'1':'0';
  process.env.TQ_DEMO_DATA='prototipo';
  delete process.env.TQ_LAN;
  const namespace=demo?'auth-demo-v1':'auth-v1', token='c'.repeat(64);
  const tokenHash=createHash('sha256').update(token).digest('hex');
  const person={id:'ana',role:'employee',email:'ana@example.test',name:'Ana en tienda',active:true};
  const account={id:person.id,name:'Nombre inicial',email:person.email,role:'employee',hash:'privado'};
  const session={email:account.email,accountId:account.id,until:Date.now()+60000,method:'password'};
  const auth={accounts:{[account.email]:account},sessions:{[tokenHash]:session},attempts:{},ready:true};
  const training={people:[person],courses:[],enrollments:[],editions:[],pathways:[],requests:[]};
  const sections=new Map(),calls=[];
  function persist() {
    for (const [section,state] of [[namespace,auth],['training',training]]) {
      sections.set(section,{rows:encode(section,state),revision:1,votes:0});
    }
  }
  persist();
  const store=createStore(async(name,params)=>{
    calls.push([name,params.p_section]);
    if (name==='tq_actor') {
      assert.equal(params.p_token,tokenHash);
      return actorRpc(sections,params);
    }
    assert.equal(name,'tq_read');
    return structuredClone(sections.get(params.p_section) || null);
  },()=>demo?'prototipo':'campus');
  const request={remoteAddress:'127.0.0.1',headers:new Headers({cookie:(demo?'tq_session_demo':'tq_session')+'='+token})};
  // An older storage adapter supplies the domain read method alone.
  return {store,legacy:{read:store.read},calls,person,account,session,auth,request,persist,tokenHash};
}

test('el arranque de identidad y snapshot de alumno conserva el resultado y elimina los volcados de sesión y plantilla',async t=>{
  const {store,legacy,calls,request}=fixture(t);
  async function bootstrap(db) {
    calls.length=0;
    const result=await handleAuth({method:'GET',parts:['me'],request,store:db});
    const actor=await getActor(request,db);
    const snapshot=await handleTraining({method:'GET',parts:['snapshot'],request,actor,store:db});
    return {account:result.data.user,snapshot};
  }
  const before=await bootstrap(legacy);
  assert.deepEqual(calls,[
    ['tq_read','auth-v1'],['tq_read','training'],
    ['tq_read','auth-v1'],['tq_read','training'],['tq_read','training']
  ]);
  assert.deepEqual(await bootstrap(store),before);
  assert.deepEqual(calls,[['tq_actor','auth-v1'],['tq_actor','auth-v1'],['tq_read','training']]);
  assert.deepEqual(before.account,{id:'ana',name:'Ana en tienda',email:'ana@example.test',role:'employee'});
});

test('la sesión indexada conserva caducidad, revocación, perfiles activos y compatibilidad con sesiones antiguas',async t=>{
  const {store,legacy,person,account,session,auth,request,persist,tokenHash,calls}=fixture(t);
  async function check(expected) {
    persist();
    assert.deepEqual(await getActor(request,store),expected);
    assert.deepEqual(await getActor(request,legacy),expected);
  }
  const expected={id:account.id,role:'employee',name:person.name,email:person.email};
  delete session.accountId;
  await check(expected);
  person.name='Ana actualizada';
  await check({...expected,name:person.name});
  person.active=false;
  await check(null);
  person.active=true;
  person.email='nueva@example.test';
  await check(null);
  person.email=account.email;
  session.accountId='otra-persona';
  await check(null);
  session.accountId=account.id;
  session.until=Date.now()-1;
  await check(null);
  session.until=Date.now()+10000;
  delete auth.sessions[tokenHash];
  await check(null);
  calls.length=0;
  assert.equal(await getActor({headers:new Headers(),remoteAddress:'127.0.0.1'},store),null);
  assert.deepEqual(calls,[]);
});

test('la consulta directa mantiene la distinción entre demo local, contraseña de empleado en LAN y cuenta de Personas',async t=>{
  const {store,session,account,request,persist,calls}=fixture(t,true);
  const remote={...request,remoteAddress:'192.168.1.25'};
  assert.equal(await getActor(remote,store),null);
  process.env.TQ_LAN='1';
  assert.equal((await getActor(remote,store)).id,account.id);
  delete session.method;
  persist();
  assert.equal(await getActor(remote,store),null);
  assert.equal((await getActor(request,store)).id,account.id);
  session.method='demo';
  persist();
  assert.equal(await getActor(remote,store),null);
  account.role='admin';
  session.method='password';
  persist();
  assert.equal(await getActor(remote,store),null);
  assert.deepEqual(await getActor(request,store),{id:account.id,role:'admin',name:account.name,email:account.email});
  assert.ok(calls.every(([name,section])=>name==='tq_actor' && section==='auth-demo-v1'));
});
