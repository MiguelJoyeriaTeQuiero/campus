'use strict';

const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {canaryToday,offsetDate,VERSION}=require('../server/demo-training.cjs');
const {activePersonIds,handleTraining}=require('../server/training.cjs');
const {materialHref}=require('../server/material-links.cjs');

// A real store scoped to this test process exercises SQLite transactions and persistence.
const originalMode=process.env.TQ_DEMO;
process.env.TQ_DEMO='1';
delete process.env.DATABASE_URL;
process.env.TQ_DB_FILE=path.join(mkdtempSync(path.join(tmpdir(),'tq-demo-formacion-')),'demo.sqlite');
const {store}=require('../server/store.cjs');
const admin={role:'admin',id:'personas'};
const employee=id=>({role:'employee',id});
const api=(method,route,actor=admin,body)=>handleTraining({method,parts:route.split('/'),actor,body,store});
after(()=>{if(originalMode===undefined)delete process.env.TQ_DEMO;else process.env.TQ_DEMO=originalMode;});

test('la primera lectura desde el juego instala una demo coherente para Tiendas y Finanzas',async()=>{
  const ids=await activePersonIds(store);
  assert.ok(ids.includes('demo-ines'));assert.ok(!ids.includes('demo-joel'));
  const state=await store.read('training',null);
  assert.equal(state.demoTrainingVersion,VERSION);
  const independent=new DatabaseSync(process.env.TQ_DB_FILE);
  try {
    assert.equal(JSON.parse(independent.prepare('SELECT value FROM campus_state WHERE name=?').get('training').value).demoTrainingVersion,VERSION);
  } finally { independent.close(); }
  const summary=await api('GET','snapshot');
  assert.ok(summary.courses.some(c=>!c.active));
  assert.ok(summary.people.some(p=>p.department==='Personas'));
  assert.ok(summary.budget.planned>summary.budget.actual&&summary.budget.actual>0);
  const day=canaryToday();
  for(const id of ['celia','marta']){
    const view=await api('GET','snapshot',employee(id));
    assert.equal(view.enrollments.every(r=>r.personId===id),true);
    assert.deepEqual(new Set(view.requests.map(r=>r.status)),new Set(['pending','approved','declined']));
    assert.ok(view.editions.some(ed=>ed.status==='active'&&ed.startDate<=day&&ed.endDate>=day));
    assert.ok(view.editions.some(ed=>ed.status==='planned'&&ed.startDate>day));
    assert.ok(view.editions.some(ed=>ed.status==='closed'&&ed.endDate<day));
    const credit=view.enrollments.find(e=>e.courseId===(id==='celia'?'demo-relevo':'demo-conciliacion')&&e.accredited);
    assert.ok(id==='celia'?credit.expiresOn>=day&&credit.expiresOn<=offsetDate(day,20):credit.expiresOn<day);
    const practice=await api('GET','practice/gestion-equipos',employee(id));
    assert.equal(practice.modules.filter(m=>m.completed).length,1);
    assert.match(materialHref(view.courses.find(c=>c.id===credit.courseId).contentUrl),/^\/materiales\/demo\//);
  }
  const course=summary.courses.find(c=>c.id==='demo-relevo');
  assert.equal((await api('PUT','courses/'+course.id,admin,{description:'Guía revisada por Personas.'})).contentUrl,course.contentUrl);
  for(const bad of ['/otra-ruta','//externo.invalid','javascript:alert(1)','https://usuario:clave@dominio.invalid/']){
    assert.equal(materialHref(bad),null);
    await assert.rejects(api('PUT','courses/'+course.id,admin,{contentUrl:bad}),{status:400});
  }
});

test('una demo anterior conserva las ediciones, el progreso y las decisiones y solo se amplía una vez',async()=>{
  await api('GET','snapshot');
  const original=await store.read('training',null);
  try {
    await store.update('training',{},state=>{
      delete state.demoTrainingVersion;
      state.courses=state.courses.filter(c=>!c.id.startsWith('demo-'));
      state.editions=state.editions.filter(e=>!e.id.startsWith('demo-'));
      state.enrollments=state.enrollments.filter(e=>!e.editionId.startsWith('demo-'));
      state.requests=state.requests.filter(r=>!r.id.startsWith('demo-'));
      state.people=state.people.filter(p=>!p.id.startsWith('demo-'));
      state.pathways=state.pathways.filter(p=>!p.id.startsWith('demo-'));
      state.editions[0].title='Edición personalizada por el equipo';
      state.people.find(p=>p.id==='celia').name='Perfil revisado';
      state.requests[0].reason='Motivo editado por su autora';
      state.practiceRecords=[{personId:'celia',courseId:'gestion-equipos',completed:[]}];
      state.editions[0].startDate='2022-01-15';
    });
    await Promise.all([activePersonIds(store),api('GET','snapshot'),api('GET','snapshot',employee('marta'))]);
    const migrated=await store.read('training',null);
    assert.equal(migrated.editions[0].title,'Edición personalizada por el equipo');
    assert.equal(migrated.editions[0].startDate,'2022-01-15');
    assert.equal(migrated.people.find(p=>p.id==='celia').name,'Perfil revisado');
    assert.deepEqual(migrated.practiceRecords.find(r=>r.personId==='celia').completed,[]);
    assert.equal(migrated.requests[0].reason,'Motivo editado por su autora');
    for(const key of ['people','courses','editions','enrollments','pathways','requests']) assert.equal(migrated[key].length,new Set(migrated[key].map(x=>x.id)).size);
    await store.update('training',{},state=>{state.requests=state.requests.filter(r=>r.id!=='demo-sol-marta-metales')});
    const reload=await api('GET','snapshot');
    assert.equal(reload.requests.some(r=>r.id==='demo-sol-marta-metales'),false);
  }finally{
    await store.update('training',{},state=>Object.assign(state,original));
  }
});

test('la lectura en empresa no ejecuta la ampliación y la fecha usa el día de Canarias también en verano',async()=>{
  delete process.env.TQ_DEMO;
  try{
    const company={read:async(name,initial)=>structuredClone(initial),update:()=>{throw Error('Intento de escribir datos de demostración en empresa')}};
    const view=await handleTraining({method:'GET',parts:['snapshot'],actor:admin,store:company});
    assert.equal(view.people.length,0);assert.equal(view.courses.length,0);
    assert.deepEqual(await activePersonIds(company),[]);
    assert.equal(canaryToday(new Date('2026-06-01T23:30:00Z')),'2026-06-02');
  }finally{process.env.TQ_DEMO='1';}
});
