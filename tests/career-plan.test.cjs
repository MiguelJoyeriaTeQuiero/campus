'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {installCareerPlan}=require('../server/install-career-plan.cjs');
const {setPosition,assignments,requirementsFor,effectiveStage}=require('../server/career-plan.cjs');
const {handleTraining}=require('../server/training.cjs');
const source=require('../server/catalogo-personas.json');
const proto=require('../server/prototype-data.json');

test('concilia el catálogo y conserva todos los identificadores y las actas',()=>{
  const state=structuredClone(proto);
  const history=structuredClone([state.enrollments,state.editions,state.requests,state.pathways]);
  const existing=state.courses.map(c=>c.id);
  assert.equal(installCareerPlan(state),true);
  assert.equal(installCareerPlan(state),false);
  assert.equal(state.courses.filter(c=>c.official).length,265);
  assert.equal(new Set(state.courses.map(c=>c.code)).size,state.courses.length);
  assert.ok(existing.every(id=>state.courses.some(c=>c.id===id)));
  assert.equal(state.courses.find(c=>c.id==='cierres').code,'CON-009');
  assert.notEqual(state.courses.find(c=>c.code==='CON-010').id,'cierres');
  assert.equal(state.courses.find(c=>c.code==='CON-026').previousCode,'DEMO-FIN-BI');
  assert.equal(state.courses.find(c=>c.code==='DEMO-FIN-CIERRE').active,false);
  assert.deepEqual([state.enrollments,state.editions,state.requests,state.pathways],history);
  const blocks=state.careerPlan.jobs.flatMap(j=>j.blocks);
  assert.equal(state.careerPlan.jobs.length,33);
  assert.equal(blocks.flatMap(b=>b.requirements).length,403);
  assert.equal(blocks.flatMap(b=>b.skills).length,323);
  assert.equal(blocks.flatMap(b=>b.requirements).filter(r=>r.qualification).length,1);
});

test('asigna por puesto y nivel, renueva por caducidad y distingue la edición de la obligación',()=>{
  const day='2026-11-27',state=structuredClone(proto);
  installCareerPlan(state);
  const plan=state.careerPlan, p={id:'test',active:true};
  setPosition(plan,p,{jobId:'P01',careerLevel:'adaptation',systemAccess:true},day);
  const courses=new Map(state.courses.map(c=>[c.code,c]));
  const id=code=>courses.get(code).id;
  const rows=[{personId:p.id,courseId:id('OBL-001'),accredited:true,accreditedOn:'2026-10-01'},
    {personId:p.id,courseId:id('OBL-002'),accredited:true,expiresOn:day},
    {personId:p.id,courseId:id('OBL-003'),accredited:true,expiresOn:'2026-11-26'},
    {personId:p.id,courseId:id('TRA-012'),editionId:'open'},
    {personId:'other',courseId:id('TRA-017'),accredited:true},
    {personId:p.id,courseId:id('OBL-004'),accredited:true,accreditedOn:'2024-01-01'},
    {personId:p.id,courseId:id('OBL-005'),accredited:true}];
  const eds=new Map([['open',{id:'open',status:'planned'}]]);
  let assigned=assignments(plan,p,courses,rows,eds,day);
  assert.equal(assigned.length,10);
  assert.equal(assigned.find(c=>c.code==='OBL-002').status,'credited');
  assert.equal(assigned.find(c=>c.code==='OBL-003').status,'renew');
  assert.equal(assigned.find(c=>c.code==='OBL-004').status,'renew');
  assert.equal(assigned.find(c=>c.code==='OBL-005').status,'review');
  assert.equal(assigned.find(c=>c.code==='TRA-012').status,'scheduled');
  assert.equal(assigned.find(c=>c.code==='TRA-017').status,'pending');
  setPosition(plan,p,{careerLevel:'n1'},day);
  assert.ok(requirementsFor(plan,p,day).some(r=>r.block==='N2'));
  setPosition(plan,p,{jobId:'P21',systemAccess:false},day);
  assigned=assignments(plan,p,courses,rows,eds,day);
  assert.equal(assigned.find(c=>c.code==='OBL-001').status,'renew');
  assert.equal(assigned.some(r=>r.code==='OBL-004'),false);
  assert.equal(assigned.some(r=>r.code==='OBL-005'),false);
  assert.equal(assigned.some(r=>r.block.startsWith('Puente')),false);
  setPosition(plan,p,{jobId:'P02',managerStage:'I',jobStartedOn:'2025-11-28',careerLevel:'n1'},day);
  assert.equal(requirementsFor(plan,p,day).some(r=>r.block==='N2'),false);
  assert.equal(effectiveStage(p,'2026-11-28'),'II');
  assert.equal(requirementsFor(plan,p,'2026-11-28').some(r=>r.block==='N2'),true);
});

test('Personas asigna el puesto, el alumno ve sólo lo suyo y puede solicitar un puente',async()=>{
  const state=structuredClone(proto); installCareerPlan(state);
  const store={read:async()=>structuredClone(state),update:async(_section,_initial,fn)=>fn(state)};
  const admin={role:'admin'},p=state.people[0],employee={id:p.id,email:p.email,role:'employee'};
  const call=(actor,method,path,body)=>handleTraining({method,parts:path.split('/'),body,actor,store});
  await call(admin,'PUT','people/'+p.id,{jobId:'P01',careerLevel:'adaptation',systemAccess:true});
  const view=await call(employee,'GET','snapshot');
  assert.deepEqual(Object.keys(view.assignments),[p.id]);
  assert.equal(view.careerPlan.jobs.length,1);
  assert.equal(view.assignments[p.id].length,10);
  const row=view.assignments[p.id][0];
  await assert.rejects(call(employee,'POST','requests',{courseId:row.courseId}),{status:409});
  await assert.rejects(call(employee,'PUT','people/'+p.id,{careerLevel:'n2'}),{status:403});
  const bridgeCode=source.jobs[0].blocks.find(b=>b.title.startsWith('Puente')).requirements.find(r=>r.entry==='request').code;
  const bridge=state.courses.find(c=>c.code===bridgeCode);
  state.requests=state.requests.filter(r=>r.personId!==p.id);
  state.enrollments=state.enrollments.filter(r=>r.personId!==p.id);
  assert.equal((await call(employee,'POST','requests',{courseId:bridge.id,reason:'Preparar el cambio de puesto'})).status,'pending');
  const fresh=state.courses.find(c=>c.official && c.hours===null && c.accreditation===null);
  assert.equal((await call(admin,'PUT','courses/'+fresh.id,{description:'Material pendiente'})).hours,null);
  await assert.rejects(call(admin,'POST','editions',{courseId:fresh.id,startDate:'2026-11-27'}),{status:409});
});
