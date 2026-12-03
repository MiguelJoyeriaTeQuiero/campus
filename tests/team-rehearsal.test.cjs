'use strict';

const {actorRpc}=require('./helpers/actor-rpc.cjs');

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createStore}=require('../server/supabase-store.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {updateTraining}=require('../server/training.cjs');
const {teamRehearsalRequest,teamNextAction,teamEvidence}=require('../server/team-rehearsal-request.cjs');

async function fixture(t) {
  const savedEnv=['TQ_DEMO','TQ_DEMO_DATA','VERCEL'].map(key=>[key,process.env[key]]);
  t.after(()=>{for(const [key,value] of savedEnv){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
  process.env.TQ_DEMO='1';process.env.TQ_DEMO_DATA='prototipo';delete process.env.VERCEL;
  const sections=new Map(),key=row=>JSON.stringify([row.kind,row.parent,row.id]);
  const db=createStore(async(name,params)=>{
    const saved=sections.get(params.p_section);
    if (name==='tq_actor') return actorRpc(sections,params);
    if(name==='tq_read')return saved?structuredClone(saved):null;
    assert.equal(name,'tq_commit');
    if((saved?.revision || 0)!==params.p_revision)return false;
    const rows=new Map((saved?.rows || []).map(row=>[key(row),row]));
    for(const row of params.p_removed)rows.delete(key(row));
    for(const row of params.p_changes)rows.set(key(row),structuredClone(row));
    sections.set(params.p_section,{revision:params.p_revision+1,rows:[...rows.values()],votes:0});
    return true;
  },()=> 'isolated');
  const origin='http://127.0.0.1:3100';
  const cookies=new Map();
  for(const profile of ['celia','marta','sara','admin']){
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store:db});
    cookies.set(profile,result.cookie.split(';')[0]);
  }
  async function call(profile,id,body) {
    const response=await teamRehearsalRequest(new Request(origin+'/campus/ensayo/api'+(!body && id?'?id='+id:''),{
      method:body?'POST':'GET',headers:{origin,'content-type':'application/json',cookie:cookies.get(profile) || '','x-tq-peer-address':'127.0.0.1'},
      body:body?JSON.stringify({accountId:profile,id,...body}):undefined
    }),db);
    return {status:response.status,...await response.json()};
  }
  function revoke(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers({cookie:cookies.get(profile)})};
    return handleAuth({method:'POST',parts:['logout'],request,store:db,body:{}});
  }
  return {db,call,revoke};
}

test('tres cuentas entregan decisiones persistentes entre puestos y sólo el equipo o Personas puede rebobinar',async t=>{
  const {db,call,revoke}=await fixture(t),id=randomUUID(),creator={id:'celia',role:'employee'};
  const send=(actor,command)=>call(actor,id,command);
  assert.equal((await call('')).status,401);
  assert.equal((await send('celia',{action:'create',accountId:'marta'})).status,403);
  const created=await send('celia',{action:'create'});
  assert.equal(created.room.myRole,'tienda');
  assert.deepEqual((await send('celia',{action:'create'})).room,created.room);
  assert.equal((await call('celia')).rooms.length,1);
  assert.ok((await call('marta')).rooms[0].roles.every(role=>!Object.hasOwn(role,'occupant')));
  assert.ok((await call('marta',id)).room.roles.every(role=>!Object.hasOwn(role,'occupant')));
  assert.equal((await teamNextAction(db,creator)).route,'ensayo/'+id);
  assert.deepEqual(await teamEvidence(db,creator),[]);
  assert.equal((await call('marta',id)).room.turn,undefined);
  assert.equal((await send('celia',{action:'join',roleId:'zona'})).status,409);
  assert.equal((await send('marta',{action:'decide',step:0,choiceId:'contrastar'})).status,403);
  const contenders=await Promise.all(['marta','sara'].map(actor=>send(actor,{action:'join',roleId:'logistica'})));
  assert.deepEqual(contenders.map(r=>r.status).sort(),[200,409]);
  const logistic=contenders[0].status===200?'marta':'sara';
  const zone=logistic==='marta'?'sara':'marta';
  await send(zone,{action:'join',roleId:'zona'});
  assert.equal((await send(zone,{action:'decide',step:2,choiceId:'cerrar'})).status,409);
  assert.equal((await send(logistic,{action:'leave',roleId:'logistica'})).status,200);
  assert.equal((await send(logistic,{action:'join',roleId:'logistica'})).status,200);
  assert.equal((await call('admin',id)).room.turn,undefined);
  const opening={action:'decide',step:0,choiceId:'avisar',note:' Sale el envío de ayer. '};
  const [delivery,retry]=await Promise.all([send('celia',opening),send('celia',opening)]);
  assert.equal(delivery.status,200);assert.equal(retry.status,200);assert.equal(retry.room.step,1);
  assert.equal(await teamNextAction(db,creator),null);
  assert.equal((await send('celia',{...opening,choiceId:'contrastar'})).status,409);
  assert.equal((await send('celia',{action:'leave',roleId:'tienda'})).status,409);
  const second=await call(logistic,id);
  assert.equal(second.room.turn.incoming.note,'Sale el envío de ayer.');
  assert.match(second.room.turn.received,/dos envíos/);
  assert.ok(!JSON.stringify(second).includes('ha hecho falta volver'));
  await send(logistic,{action:'decide',step:1,choiceId:'cruzar'});
  assert.match((await call(zone,id)).room.turn.received,/confirma que tiene la unidad/);
  const finished=await send(zone,{action:'decide',step:2,choiceId:'verificar'});
  assert.deepEqual(finished.room.timeline.map(e=>e.roleId),['tienda','logistica','zona']);
  assert.match(finished.room.timeline[1].effect,/volver a contactar/);
  assert.equal(finished.room.timeline[1].incoming.note,'Sale el envío de ayer.');
  assert.deepEqual((await call('admin',id)).room.timeline,finished.room.timeline);
  assert.deepEqual((await call('celia',id)).room.timeline,finished.room.timeline);
  assert.equal((await teamEvidence(db,creator))[0].skill,'Comunicar una incidencia');

  // An admin can take a seat as a participant. The signed-in fourth employee
  // cannot read that team's replay or acquire one of its positions.
  const otherId=randomUUID();
  await call('admin',otherId,{action:'create'});
  await call('marta',otherId,{action:'join',roleId:'logistica'});
  await call('sara',otherId,{action:'join',roleId:'zona'});
  assert.equal((await call('celia',otherId)).status,403);
  await call('admin',otherId,{action:'decide',step:0,choiceId:'contrastar'});
  await call('marta',otherId,{action:'decide',step:1,choiceId:'esperar'});
  assert.match((await call('sara',otherId)).room.turn.received,/no indica la referencia/);
  await call('sara',otherId,{action:'decide',step:2,choiceId:'cerrar'});
  assert.equal((await call('celia',otherId)).status,403);
  assert.equal((await call('celia')).rooms.some(room=>room.id===otherId),false);

  await updateTraining(db,state=>{
    state.people.find(person=>person.id==='celia').active=false;
    return state;
  });
  await revoke('sara');
  for(const formerMember of ['celia','sara']){
    assert.equal((await call(formerMember)).status,401);
    assert.equal((await call(formerMember,id)).status,401);
    assert.equal((await send(formerMember,{action:'decide',step:2,choiceId:'cerrar'})).status,401);
  }
});
