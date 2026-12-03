'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {handleAuth} = require('../server/auth.cjs');
const {encode,decode} = require('../server/campus-records.cjs');
const {readTraining,handleTraining} = require('../server/training.cjs');
const {courseUpdatesRequest,courseUpdatesSummary} = require('../server/course-updates-request.cjs');

async function setup() {
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const rows = new Map();
  const db = {
    read(section,initial) {return rows.has(section) ? decode(rows.get(section)) : structuredClone(initial);},
    update(section,initial,change) {
      const state=this.read(section,initial);
      const result=change(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  const origin='http://127.0.0.1:3100';
  async function login(profile) {
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request:{remoteAddress:'127.0.0.1',headers:new Headers()},store:db});
    return result.cookie.split(';')[0];
  }
  const admin=await login('admin'), student=await login('celia'), other=await login('marta');
  await readTraining(db);
  const courseId='course-test-version';
  const material={id:'lesson',title:'Recepción en tienda',kind:'text',text:'Lee la referencia. Anota el número en papel. Guarda el albarán.'};
  db.update('training',{},s=>{
    s.courses.push({id:courseId,title:'Recepción de piezas',code:'R-100',active:true,materials:[material]});
    s.enrollments.push({id:'older',editionId:'one',personId:'celia',courseId,accredited:true,accreditedOn:'2024-01-15',expiresOn:'2025-01-15'});
    s.enrollments.push({id:'recent',editionId:'two',personId:'marta',courseId,accredited:false});
  });
  async function call(cookie,body,id=courseId,source=origin) {
    const res=await courseUpdatesRequest(new Request(origin+'/campus/novedades/api'+(id ? '?courseId='+id : ''),{
      method:body ? 'POST' : 'GET',headers:{cookie,origin:source,'content-type':'application/json','x-tq-peer-address':'127.0.0.1'},
      body:body ? JSON.stringify(body) : undefined
    }),db);
    return {status:res.status,...await res.json()};
  }
  const accountId=(await call(admin)).accountId;
  const publish={action:'publish',accountId,id:randomUUID(),courseId,expectedVersion:0,materialId:'lesson',step:'Registrar el número del albarán',
    before:'Anota el número en papel.',after:'Registra el número en el ERP.',question:'Acaba de llegar el albarán. ¿Dónde dejas el número?',
    options:['En la libreta','En el ERP'],correctIndex:1,explanation:'El equipo puede consultar la referencia compartida en el ERP.'};
  return {db,call,admin,student,other,publish,courseId};
}

test('publicación atómica sobre la lección, control de versión, audiencias y privacidad de la comprobación',async()=>{
  const {db,call,admin,student,other,publish,courseId}=await setup();
  assert.equal((await call('')).status,401);
  assert.equal((await call(admin,publish,courseId,'https://otro.example')).status,403);
  assert.equal((await call(student,{...publish,accountId:'celia'})).status,403);
  assert.equal((await call(admin,{...publish,accountId:'otra'})).status,403);
  assert.equal((await call(admin,{...publish,before:'No existe en la lección.'})).status,409);
  const saved=await call(admin,publish);
  assert.equal(saved.version,1);
  assert.deepEqual(await call(admin,publish),saved);
  assert.equal((await call(admin,{...publish,id:randomUUID()})).status,409);
  assert.equal((await call(admin,{...publish,step:'Otro paso'})).status,409);
  const state=await readTraining(db);
  assert.equal(state.courses.find(c=>c.id===courseId).materials[0].text,'Lee la referencia. Registra el número en el ERP. Guarda el albarán.');
  assert.deepEqual(state.courseUpdates[0].audience,['celia']);
  const [change]=(await call(student)).changes;
  assert.equal(change.status,'pending');
  assert.equal(change.correctIndex,undefined);
  assert.equal(change.explanation,undefined);
  assert.equal(change.recipients,undefined);
  assert.equal((await call(other)).status,404);
  db.update('training',{},s=>{s.enrollments.find(e=>e.id==='recent').accredited=true;});
  assert.deepEqual((await call(other)).changes,[]);
  assert.equal((await call(other,{action:'review',id:publish.id,accountId:'marta',answer:1})).status,404);
  const snapshot=await handleTraining({method:'GET',parts:[],store:db,actor:{id:'celia',role:'employee'}});
  assert.equal(JSON.stringify(snapshot).includes(publish.question),false);
  assert.equal((await call(admin)).changes[0].correctIndex,1);
});

test('un fallo admite reintento; cada versión nueva se confirma aparte y sustituye el paso anterior',async()=>{
  const {db,call,admin,student,publish,courseId}=await setup();
  const actor={role:'employee',id:'celia'};
  const summary=async()=>courseUpdatesSummary(db,actor,await readTraining(db));
  assert.equal((await summary()).nextAction,null);
  await call(admin,publish);
  assert.equal((await summary()).nextAction.route,'novedades/'+courseId);
  const answer={action:'review',accountId:'celia',id:publish.id,answer:0};
  assert.equal((await call(student,{...answer,accountId:'marta'})).status,403);
  assert.equal((await call(student,{...answer,answer:-1})).status,400);
  assert.equal((await call(student,answer)).completed,false);
  assert.deepEqual((await summary()).competencies,[]);
  assert.equal((await call(student,answer)).explanation,publish.explanation);
  assert.deepEqual((await call(student)).changes[0].answers,[0]);
  assert.equal((await call(student,{...answer,answer:1})).completed,true);
  const reviewed=(await call(student)).changes[0];
  assert.equal(reviewed.status,'completed');
  assert.ok(reviewed.completedAt);
  assert.equal((await summary()).nextAction,null);
  assert.equal((await summary()).competencies[0].evidence[0].label,publish.step);
  const next={...publish,id:randomUUID(),expectedVersion:1,before:publish.after,after:'Escanea el albarán en el ERP.'};
  assert.equal((await call(admin,next)).version,2);
  const [current,old]=(await call(student)).changes;
  assert.equal(current.status,'pending');
  assert.equal(current.explanation,undefined);
  assert.equal(old.status,'superseded');
  assert.equal(old.completedAt,reviewed.completedAt);
  assert.equal((await call(student,answer)).status,409);
  assert.equal((await summary()).nextAction.title,publish.step);
  assert.equal((await call(student,{...answer,id:next.id,answer:1})).completed,true);
  assert.equal((await summary()).nextAction,null);
  const evidence=(await summary()).competencies[0].evidence;
  assert.equal(evidence.length,2);
  assert.equal(evidence[1].type,'Comprobación de una versión anterior');
  db.update('training',{},s=>{s.enrollments.find(e=>e.id==='older').accredited=false;});
  assert.deepEqual(await summary(),{nextAction:null,competencies:[]});
});
