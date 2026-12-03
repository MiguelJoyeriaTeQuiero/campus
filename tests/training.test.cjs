'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { handleTraining, findTrainingPerson, visibleCourse, visibleCourses } = require('../server/training.cjs');
const admin = {id:'personas',role:'admin',name:'Personas'};
const existingMode=process.env.TQ_DEMO;
test.beforeEach(()=>{delete process.env.TQ_DEMO;});
test.afterEach(()=>{if(existingMode===undefined)delete process.env.TQ_DEMO;else process.env.TQ_DEMO=existingMode;});
const mockStore = () => {
  const committed = new Map();
  return {
    async read(name, initial) {return structuredClone(committed.get(name) ?? initial);},
    async update(name, initial, transform) {
      const state = structuredClone(committed.get(name) ?? initial);
      const result = transform(state);
      committed.set(name,state);
      return structuredClone(result);
    }
  };
};
function service() {
  const store=mockStore();
  const call=(method,path,body,actor=admin)=>handleTraining({method,parts:path.split('/'),body,actor,store});
  return {store,call};
}
test('la consulta directa de cursos conserva la visibilidad de los itinerarios, del plan y de los materiales',async()=>{
  const person={id:'ana',role:'employee',email:'ana@example.test',active:true,position:'Venta',jobId:'puesto'};
  const ids=['publico','inscrito','itinerario','comun','puesto','oculto'];
  const courses=ids.map(id=>({id,code:id,title:id,active:id==='publico',
    materials:[{id:'visible'},{id:'borrador',hidden:true}],materialOrder:['borrador','visible']}));
  const state={people:[person],courses,enrollments:[{courseId:'inscrito',personId:person.id},{courseId:'oculto',personId:'otra'}],
    pathways:[{position:'Ventas',positionAliases:['Venta'],courseIds:['itinerario']}],
    careerPlan:{common:[{code:'comun'}],jobs:[{id:'puesto',blocks:[{requirements:[{code:'puesto'}]}]}]}};
  const store={read:async()=>state};
  assert.deepEqual((await visibleCourses(store,person)).map(c=>c.id),ids.slice(0,-1));
  assert.deepEqual((await visibleCourses(store,admin)).map(c=>c.id),ids);
  for (const id of ids.slice(0,-1)) {
    const course=await visibleCourse(store,person,id);
    assert.deepEqual(course.materialOrder,['visible']);
    assert.deepEqual(course.materials,[{id:'visible'}]);
  }
  assert.deepEqual((await visibleCourse(store,admin,'oculto')).materialOrder,['borrador','visible']);
  await assert.rejects(visibleCourse(store,person,'oculto'),{status:404});
  person.active=false;
  await assert.rejects(visibleCourse(store,person,'publico'),{status:403});
});
test('el arranque devuelve la cuenta y la misma vista autorizada en una lectura', async () => {
  const {call,store}=service();
  const person=await call('POST','people',{name:'Lara',email:'lara@example.com',position:'Venta'});
  await call('POST','people',{name:'Juan',email:'juan@example.com',position:'Venta'});
  let reads=0;
  const originalRead=store.read;
  store.read=(...args)=>{reads++;return originalRead(...args);};
  for (const actor of [admin,{id:person.id,name:person.name,role:'employee',email:person.email}]) {
    const snapshot=await call('GET','snapshot',null,actor);
    reads=0;
    const result=await call('GET','bootstrap',null,{...actor,privateField:'fuera de la respuesta'});
    assert.equal(reads,1);
    assert.deepEqual(result.snapshot,snapshot);
    assert.deepEqual(result.user,{id:actor.id,name:actor.name,email:actor.email,role:actor.role});
  }
  reads=0;
  await assert.rejects(call('GET','bootstrap',null,null),{status:401});
  await assert.rejects(call('GET','bootstrap',null,{role:'guest'}),{status:403});
  assert.equal(reads,0);
});
test('un alta manual alimenta el catálogo, la convocatoria y el expediente individual', async () => {
  const {store,call}=service();
  const person=await call('POST','people',{name:'Lara',email:'LARA@example.com',center:'Tacoronte',position:'Venta'});
  const other=await call('POST','people',{name:'Juan',email:'juan@example.com',center:'Centro',position:'Venta'});
  const employee={id:person.id,email:person.email,role:'employee'};
  const course=await call('POST','courses',{title:'Recepción de piezas',accreditation:'checklist',minAttendance:75,validityMonths:12,hours:4});
  await call('POST','pathways',{title:'Primer mes en tienda',position:'Venta',courseIds:[course.id]});
  const edition=await call('POST','editions',{courseId:course.id,startDate:'2026-01-02',capacity:1,cost:55,audience:{center:'Tacoronte'}});
  await assert.rejects(call('POST','editions/'+edition.id+'/enroll',{personIds:[other.id]}),{status:409});
  assert.equal((await call('POST','editions/'+edition.id+'/enroll',{personIds:[person.id]})).updated,0);
  let view=await call('GET','snapshot',null,employee);
  assert.equal(view.people.length,1);
  assert.equal(view.enrollments.length,1);
  assert.equal(view.pathways[0].completed,0);
  assert.equal(view.editions[0].cost,undefined);
  assert.equal(view.budget,undefined);
  await assert.rejects(call('POST','courses',{title:'Otro curso'},employee),{status:403});
  const attendance='editions/'+edition.id+'/attendance';
  await assert.rejects(call('POST',attendance,{rows:[{personId:person.id,attendance:95,passed:true}],close:true}),{status:409});
  view=await call('GET','snapshot',null,employee);
  assert.equal(view.enrollments[0].attendance,null);
  await call('POST',attendance,{rows:[{personId:person.id,attendance:95,passed:true,evidence:'Lista T1 revisada por el taller.'}],close:true});
  const adminView=await call('GET','snapshot');
  assert.equal(adminView.budget.hours,4);
  view=await call('GET','snapshot',null,employee);
  assert.equal(view.enrollments[0].accredited,true);
  assert.ok(view.enrollments[0].expiresOn>view.enrollments[0].accreditedOn);
  assert.equal(view.pathways[0].completed,1);
  const duplicated=await call('POST','editions/'+edition.id+'/duplicate',{startDate:'2026-03-01',endDate:'2026-03-01'});
  assert.equal(duplicated.participantCount,0);
  assert.equal(duplicated.status,'planned');
  assert.equal((await call('GET','snapshot',null,employee)).editions.length,1);
  await call('PUT','people/'+person.id,{active:false});
  assert.equal(await findTrainingPerson(store,person.email),null);
  await assert.rejects(call('GET','snapshot',null,employee),{status:403});
});
test('solicitudes se aprueban e inscriben juntas y una decisión repetida no duplica plazas', async () => {
  const {call}=service();
  const person=await call('POST','people',{name:'Alba',email:'alba@example.com'});
  const employee={id:person.id,role:'employee',email:person.email};
  const course=await call('POST','courses',{title:'Segunda campaña'});
  const req=await call('POST','requests',{courseId:course.id,personId:'otro',reason:'Atención en tienda'},employee);
  assert.equal(req.personId,person.id);
  await assert.rejects(call('POST','requests',{courseId:course.id},employee),{status:409});
  const ed=await call('POST','editions',{courseId:course.id,startDate:'2026-12-05',capacity:1});
  const body={status:'approved',editionId:ed.id};
  await call('POST','requests/'+req.id+'/decision',body);
  await call('POST','requests/'+req.id+'/decision',body);
  const own=await call('GET','snapshot',null,employee);
  assert.equal(own.requests[0].status,'approved'); assert.equal(own.enrollments.length,1);
  await assert.rejects(call('POST','requests/'+req.id+'/decision',{status:'declined',decisionNote:'Otra fecha'}),{status:409});
});
test('el modo empresa parte vacío y la demo incluye datos consistentes', async () => {
  const previous=process.env.TQ_DEMO;
  try {
    delete process.env.TQ_DEMO;
    const production=await service().call('GET','snapshot');
    assert.deepEqual(production.people,[]);
    assert.deepEqual(production.editions,[]);
    process.env.TQ_DEMO='1';
    const {call,store}=service();
    const person=await findTrainingPerson(store,'CELIA@TEQUIERO.DEMO');
    assert.equal(person.id,'celia');
    const view=await call('GET','snapshot',null,{id:person.id,email:person.email,role:'employee'});
    assert.equal(view.pathways[0].completed,3);
    assert.equal(view.enrollments.every(x=>x.personId==='celia'),true);
  } finally {
    if(previous===undefined)delete process.env.TQ_DEMO; else process.env.TQ_DEMO=previous;
  }
});
test('la práctica guarda el progreso individual y conserva la separación con la acreditación presencial', async () => {
  process.env.TQ_DEMO='1';
  const {call}=service(), celia={id:'celia',role:'employee'}, noa={id:'demo-noa',role:'employee'};
  await assert.rejects(call('GET','practice/gestion-equipos',null,noa),{status:403});
  let data=await call('GET','practice/gestion-equipos',null,celia);
  assert.equal(data.modules.length,3);
  assert.equal(data.modules[0].correct,undefined);
  const id=data.modules[0].id;
  data=await call('POST','practice/gestion-equipos/'+id,{optionIndex:2},celia);
  assert.equal(data.correct,false); assert.equal(data.modules[0].completed,false);
  data=await call('POST','practice/gestion-equipos/'+id,{optionIndex:0},celia);
  assert.equal(data.correct,true);
  assert.equal((await call('GET','practice/gestion-equipos',null,celia)).modules[0].completed,true);
  assert.equal((await call('GET','snapshot',null,celia)).enrollments.find(e=>e.courseId==='gestion-equipos').accredited,false);
});

