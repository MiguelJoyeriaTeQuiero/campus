'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {storeValidationRequest}=require('../server/store-validation-request.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {handleTraining}=require('../server/training.cjs');
const {encode,decode}=require('../server/campus-records.cjs');
const {canaryToday,offsetDate}=require('../server/demo-training.cjs');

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
  const training=(method,parts,body)=>handleTraining({method,parts,body,actor:{id:'admin',role:'admin'},store});
  const authRequest={remoteAddress:'127.0.0.1',headers:new Headers()};
  async function login(profile) {
    const response=await handleAuth({method:'POST',parts:['demo'],body:{profile},request:authRequest,store});
    return response.cookie.split(';')[0];
  }
  const admin=await login('admin'), celia=await login('celia'), sara=await login('sara'), marta=await login('marta');
  async function call(method,cookie,body,source=origin) {
    const request=new Request(origin+'/campus/validaciones/api',{
      method,headers:{host:'127.0.0.1:3000',origin:source,'content-type':'application/json','x-tq-peer-address':'127.0.0.1',cookie},
      body:body===undefined?undefined:JSON.stringify(body)
    });
    const response=await storeValidationRequest(request,store);
    return {status:response.status,body:await response.json()};
  }
  return {call,training,admin,celia,sara,marta,store,authRequest};
}

const steps=['Describe la situación observada.','Escucha el punto de vista de la persona.','Acuerda un siguiente paso verificable.'];
const template={kind:'template',courseId:'gestion-equipos',steps,expectedVersion:0};
const appoint={kind:'reviewer',personId:'sara',center:'Tienda Centro',enabled:true};

test('el alumno ve su orientación demo y el responsable solo los expedientes de su tienda',async()=>{
  const {call,training,admin,celia,sara,marta}=await setup();
  assert.equal((await call('GET','')).status,401);
  const initial=(await call('GET',celia)).body;
  assert.equal(initial.canReview,false);
  assert.deepEqual(initial.people,[]);
  assert.deepEqual(initial.templates,[]);
  assert.ok(initial.assignments.every(a=>a.personId==='celia'));
  const demo=initial.assignments.find(a=>a.courseId==='venta-consultiva');
  assert.equal(demo.status,'support');
  assert.match(demo.reviews[0].note,/piezas/);
  assert.equal((await call('PUT',celia,template)).status,403);
  assert.equal((await call('PUT',admin,template,'https://otro.example')).status,403);
  assert.equal((await call('PUT',admin,{...template,steps:[steps[0],steps[0],steps[1]]})).status,400);
  assert.equal((await call('PUT',admin,template)).status,200);
  assert.equal((await call('PUT',admin,template)).status,200);
  assert.equal((await call('PUT',admin,appoint)).status,409);
  await training('PUT',['people','sara'],{center:'Tienda Centro'});
  assert.equal((await call('PUT',admin,appoint)).status,200);
  assert.equal((await call('PUT',admin,appoint)).status,200);
  const team=(await call('GET',sara)).body;
  assert.equal(team.canReview,true);
  assert.deepEqual(team.people,[]);
  assert.ok(team.assignments.every(a=>a.center==='Tienda Centro'));
  assert.ok(team.assignments.some(a=>a.personId==='sara' && !a.reviewable));
  assert.ok(team.assignments.some(a=>a.personId==='celia' && a.reviewable));
  const manager=(await call('GET',admin)).body;
  assert.equal(manager.reviewers.filter(r=>r.personId==='sara').length,1);
  const enrollmentOf=id=>manager.assignments.find(a=>a.personId===id && a.courseId===template.courseId);
  const observe=id=>({kind:'review',id:randomUUID(),enrollmentId:enrollmentOf(id).enrollmentId,templateVersion:1,previousReviewId:null,checks:[true,false,true]});
  assert.equal((await call('POST',sara,observe('sara'))).status,403);
  assert.equal((await call('POST',sara,observe('hugo-ventura'))).status,404);
  assert.equal((await call('POST',marta,observe('celia'))).status,403);
  await training('PUT',['people','sara'],{center:'Tienda Norte'});
  assert.equal((await call('POST',sara,observe('celia'))).status,403);
  await training('PUT',['people','sara'],{center:appoint.center});
  assert.equal((await call('GET',sara)).body.canReview,false);
  assert.ok((await call('GET',sara)).body.assignments.every(a=>a.personId==='sara'));
  assert.equal((await call('PUT',admin,appoint)).status,200);
  assert.equal((await call('PUT',admin,{...appoint,enabled:false})).status,200);
  assert.equal((await call('GET',sara)).body.canReview,false);
});

test('las revisiones son atómicas, guardan la plantilla observada y no modifican la acreditación',async()=>{
  const {call,training,admin,celia,sara,store}=await setup();
  await training('PUT',['people','sara'],{center:appoint.center});
  await call('PUT',admin,template);
  await call('PUT',admin,appoint);
  const before=store.read('training').enrollments;
  const target=async cookie=>(await call('GET',cookie)).body.assignments.find(a=>a.personId==='celia' && a.courseId===template.courseId);
  const waiting=await target(sara);
  const observed={kind:'review',id:randomUUID(),enrollmentId:waiting.enrollmentId,templateVersion:1,previousReviewId:null,checks:[true,false,true],note:'Ensaya la escucha antes de la próxima práctica.'};
  assert.equal((await call('POST',sara,{...observed,checks:[true,null,true]})).status,400);
  assert.equal((await call('POST',sara,observed)).status,200);
  assert.equal((await call('POST',sara,observed)).status,200);
  assert.equal((await call('POST',sara,{...observed,note:'Distinto'})).status,409);
  const after=await target(celia);
  assert.equal(after.status,'support');
  assert.equal(after.reviews.length,1);
  assert.equal(after.reviews[0].reviewerName,'Sara Medina');
  assert.equal(after.reviews[0].note,observed.note);
  const approved={...observed,id:randomUUID(),previousReviewId:observed.id,checks:[true,true,true],note:''};
  assert.equal((await call('POST',sara,{...approved,previousReviewId:null})).status,409);
  assert.equal((await call('POST',sara,approved)).status,200);
  assert.equal((await target(celia)).status,'validated');
  assert.equal((await call('POST',sara,{...approved,id:randomUUID(),previousReviewId:approved.id})).status,409);
  const revised={...template,expectedVersion:1,steps:[...steps.slice(0,2),'Anota el compromiso y programa una revisión.']};
  assert.equal((await call('PUT',admin,revised)).status,200);
  assert.equal((await call('PUT',admin,{...template,expectedVersion:0})).status,409);
  assert.equal((await call('POST',sara,{...approved,id:randomUUID(),previousReviewId:approved.id})).status,409);
  const past=await target(celia);
  assert.equal(past.status,'pending');
  assert.equal(past.templateVersion,2);
  assert.deepEqual(past.steps,revised.steps);
  assert.deepEqual(past.reviews.map(r=>r.id),[observed.id,approved.id]);
  assert.deepEqual(past.reviews[1].steps,steps);
  assert.equal(past.reviews[1].status,'validated');
  assert.deepEqual(store.read('training').enrollments,before);
});

test('la instalación de empresa abre sin plantillas, responsables ni evaluaciones de ejemplo',async()=>{
  const {call,store,authRequest}=await setup();
  process.env.TQ_DEMO='0';
  process.env.TQ_ADMIN_EMAIL='personas@example.test';
  process.env.TQ_ADMIN_PASSWORD='Inicial-empresa-pruebas!';
  const logged=await handleAuth({method:'POST',parts:['login'],request:authRequest,store,body:{
    email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD
  }});
  const {body}=await call('GET',logged.cookie.split(';')[0]);
  assert.deepEqual(body.templates,[]);
  assert.deepEqual(body.reviewers,[]);
  assert.deepEqual(body.assignments,[]);
});

test('el resultado de tienda distingue acreditación vigente, caducada y cierre sin acreditar',async()=>{
  const {call,admin,celia,store}=await setup();
  await call('PUT',admin,template);
  const assignment=async ()=>(await call('GET',celia)).body.assignments.find(a=>a.courseId===template.courseId);
  const {enrollmentId}=await assignment();
  const day=canaryToday();
  function setCredit(accredited,expiresOn,editionStatus) {
    store.update('training',null,state=>{
      const row=state.enrollments.find(e=>e.id===enrollmentId);
      Object.assign(row,{accredited,expiresOn});
      state.editions.find(e=>e.id===row.editionId).status=editionStatus;
    });
  }
  setCredit(true,offsetDate(day,-1),'closed');
  const expired=await assignment();
  assert.equal(expired.creditStatus,'expired');
  assert.equal(expired.accredited,true);
  setCredit(true,day,'closed');
  assert.equal((await assignment()).creditStatus,'accredited');
  setCredit(false,null,'closed');
  assert.equal((await assignment()).creditStatus,'uncredited');
  setCredit(false,null,'active');
  assert.equal((await assignment()).creditStatus,'pending');
});
