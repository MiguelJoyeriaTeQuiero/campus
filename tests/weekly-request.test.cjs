'use strict';

const {actorRpc}=require('./helpers/actor-rpc.cjs');

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createStore}=require('../server/supabase-store.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {handleGame}=require('../server/game.cjs');
const {handleTraining}=require('../server/training.cjs');
const {weeklyRequest}=require('../server/weekly-request.cjs');

// Use the production compare-and-swap store against an isolated in-memory RPC.
function fixtureStore() {
  const sections=new Map(), key=r=>JSON.stringify([r.kind,r.parent,r.id]);
  return createStore(async(name,p)=>{
    const saved=sections.get(p.p_section);
    if (name==='tq_actor') return actorRpc(sections,p);
    if (name==='tq_read') return saved?structuredClone(saved):null;
    assert.equal(name,'tq_commit');
    if ((saved?.revision || 0)!==p.p_revision) return false;
    const rows=new Map((saved?.rows || []).map(r=>[key(r),r]));
    for (const row of p.p_removed) rows.delete(key(row));
    for (const row of p.p_changes) rows.set(key(row),structuredClone(row));
    sections.set(p.p_section,{revision:p.p_revision+1,rows:[...rows.values()],votes:0});
    return true;
  },()=> 'test');
}

async function setup() {
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const store=fixtureStore(), origin='http://127.0.0.1:3000';
  const actor={role:'admin',id:'personas'};
  const training=(method,parts,body)=>handleTraining({method,parts,body,store,actor});
  const game=(method,parts,body)=>handleGame({method,parts,body,store,actor});
  async function login(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    return (await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store})).cookie.split(';')[0];
  }
  const admin=await login('admin'), student=await login('celia'), other=await login('marta');
  let date=new Date('2027-07-14T18:00:00Z');
  const setTime=value=>{date=new Date(value);};
  async function call(method,cookie,body,requestOrigin=origin) {
    const request=new Request(origin+'/campus/retos/api',{method,headers:{'content-type':'application/json',origin:requestOrigin,cookie,'x-tq-peer-address':'127.0.0.1'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const response=await weeklyRequest(request,store,()=>date);
    return {status:response.status,...await response.json()};
  }
  const course=await training('POST',['courses'],{title:'Repasar venta'});
  const lesson=await training('POST',['courses',course.id,'materials'],{kind:'text',title:'Atención al cliente',text:'Escucha a tu cliente.'});
  const id=randomUUID(), quizId='en-el-mostrador';
  const spec={id,quizId,title:'Venta en tienda',startsOn:'2027-07-15',endsOn:'2027-07-21',questions:[
    {id:'mostrador-1',courseId:course.id,materialId:lesson.id},{id:'mostrador-2'},{id:'mostrador-3'}]};
  const answer=(i,optionIndex,cookie=student)=>call('PUT',cookie,{challengeId:id,questionId:spec.questions[i].id,optionIndex,personId:'marta'});
  return {call,admin,student,other,course,lesson,game,training,spec,answer,setTime,login};
}

test('Personas publica tres preguntas inmutables y las tiendas responden durante el plazo canario',async()=>{
  const {call,admin,student,other,course,lesson,game,training,spec,answer,setTime,login}=await setup();
  const {id}=spec;
  const view=async cookie=>(await call('GET',cookie)).challenges.find(c=>c.id===id);
  assert.equal((await call('GET','')).status,401);
  assert.equal((await call('POST',student,spec)).status,403);
  assert.equal((await call('POST',admin,spec,'https://ejemplo.test')).status,403);
  assert.equal((await call('POST',admin,{...spec,endsOn:'2027-02-31'})).status,400);
  assert.equal((await call('POST',admin,{...spec,questions:spec.questions.slice(0,2)})).status,400);
  assert.equal((await call('POST',admin,{...spec,questions:Array(3).fill(spec.questions[0])})).status,400);
  assert.equal((await call('POST',admin,{...spec,questions:[{...spec.questions[0],materialId:'otro'},...spec.questions.slice(1)]})).status,400);
  assert.equal((await call('POST',admin,spec)).challenge.status,'scheduled');
  await game('DELETE',['quizzes',spec.quizId]);
  assert.equal((await call('POST',admin,spec)).status,200);
  assert.equal((await call('POST',admin,{...spec,title:'Otro'})).status,409);
  assert.equal((await call('GET',student)).quizzes,undefined);
  assert.equal(await view(student),undefined);
  assert.equal((await answer(0,1)).status,404);
  setTime('2027-07-14T23:00:00Z');
  assert.equal((await view(student)).status,'open');
  assert.equal((await answer(1,0)).status,409);
  assert.equal((await answer(0,42)).status,400);
  const concurrent=await Promise.all([answer(0,1),answer(0,2)]);
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  const chosen=concurrent[0].status===200?1:2;
  assert.equal((await answer(0,chosen)).challenge.answeredCount,1);
  const resumed=await view(await login('celia'));
  assert.equal(resumed.answeredCount,1);
  assert.doesNotMatch(JSON.stringify(resumed),/correctIndex|explanation|score|review|courseId/);
  assert.equal((await view(other)).answeredCount,0);
  setTime('2027-07-21T22:59:59Z');
  await answer(1,2);
  const completed=(await answer(2,0)).challenge;
  assert.equal(completed.completed,true);
  assert.equal(completed.score,chosen===1?3:2);
  assert.equal(completed.review[0].courseId,course.id);
  assert.equal(completed.review[0].materialId,lesson.id);
  assert.ok(completed.review[0].explanation);
  await answer(0,0,other);
  const stats=(await view(admin)).stats;
  assert.equal(stats.participants,2);assert.equal(stats.completed,1);
  assert.equal(stats.questions[1].correct,1);assert.equal(stats.questions[1].answered,1);
  await training('PUT',['courses',course.id,'materials',lesson.id],{hidden:true});
  assert.equal((await view(student)).review[0].materialId,null);
  await training('PUT',['courses',course.id],{active:false});
  assert.equal((await view(student)).review[0].courseId,null);
  setTime('2027-07-21T23:00:00Z');
  assert.equal((await view(other)).status,'closed');
  assert.equal((await answer(1,2,other)).status,409);
  assert.equal((await answer(0,0,other)).status,200);
  assert.equal((await view(other)).review[1].chosenIndex,null);
});

test('el ejemplo de la demo conserva su semana y no se vuelve a abrir al leerlo',async()=>{
  const {call,student,setTime}=await setup();
  const first=(await call('GET',student)).challenges[0];
  assert.equal(first.status,'open');assert.equal(first.questions.length,3);
  setTime('2028-04-04T10:00:00Z');
  const later=(await call('GET',student)).challenges[0];
  assert.equal(later.id,first.id);assert.equal(later.startsOn,first.startsOn);assert.equal(later.status,'closed');
  assert.equal(later.review,undefined);
});
