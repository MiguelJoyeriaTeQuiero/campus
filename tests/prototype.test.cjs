'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { handleTraining } = require('../server/training.cjs');
const { DatabaseSync } = require('node:sqlite');
const { importPrototype, importStudent } = require('../scripts/cargar-prototipo.cjs');

test('la cuenta de estudiante tiene su itinerario, plazas, solicitudes y cuaderno propios', async () => {
  const db = new DatabaseSync(':memory:');
  const account = {id:'alumna-local',email:'alumna@example.test',name:'Alumna',position:'Equipo de tienda',level:'',active:true};
  const call = (method, route, body) => handleTraining({method, parts:route.split('/'), actor:{...account,role:'employee'}, store, body});
  const read = () => JSON.parse(db.prepare("SELECT value FROM campus_state WHERE name='training'").get().value);
  const write = value => db.prepare("UPDATE campus_state SET value=? WHERE name='training'").run(JSON.stringify(value));
  const store = {read, update(key, initial, change) { const state=read(); const result=change(state); write(state); return result; }};
  try {
    importPrototype(db);
    const original = read();
    original.people.push(account);
    write(original);
    assert.equal(importStudent(db, account.id), true);
    const view = await call('GET','snapshot');
    assert.equal(view.me.name, account.name);
    assert.equal(view.me.prototypeLearner,true);
    assert.equal(view.enrollments.length,8);
    assert.equal(view.enrollments.filter(e=>e.accredited).length,4);
    assert.equal(view.editions.filter(e=>e.status==='planned').length,3);
    assert.ok(view.pathways.some(p => p.total === 5 && p.completed === 3));
    assert.deepEqual(new Set(view.requests.map(r=>r.status)),new Set(['pending','approved','declined']));
    assert.equal(view.me.career.recommendations.length,3);
    const current=read();
    assert.deepEqual(current.editions.find(e=>e.id==='plan-tie-019'),original.editions.find(e=>e.id==='plan-tie-019'));
    for(const e of current.editions) assert.ok(current.enrollments.filter(r=>r.editionId===e.id).length<=e.capacity);
    await call('POST','practice/gestion-equipos/seguimiento',{optionIndex:0});
    const afterPractice=read();
    assert.equal(afterPractice.practiceRecords[0].personId,account.id);
    assert.equal(importStudent(db,account.id),false);
    assert.deepEqual(read(),afterPractice);
    assert.throws(()=>importStudent(db,'desconocida'));
    assert.deepEqual(read(),afterPractice);
  } finally { db.close(); }
});

test('la carga explícita conserva fichas y modificaciones, y una colisión revierte todo el lote', () => {
  const db = new DatabaseSync(':memory:');
  const original = {id:'existente', name:'Persona anterior', email:'ejemplo@example.test'};
  const rows = {people:[original], courses:[], pathways:[], editions:[], enrollments:[], requests:[]};
  db.exec('CREATE TABLE campus_state (name TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const read = name => db.prepare('SELECT value FROM campus_state WHERE name=?').get(name)?.value;
  const write = value => db.prepare('INSERT OR REPLACE INTO campus_state VALUES (?,?)').run('training', JSON.stringify(value));
  try {
    const conflict = {...rows, courses:[{id:'anterior',code:'TIE-019'}]};
    write(conflict);
    assert.throws(() => importPrototype(db), /code/);
    assert.deepEqual(JSON.parse(read('training')), conflict);
    assert.equal(read('training-before-prototype-v1'), undefined);
    write(rows);
    assert.equal(importPrototype(db), true);
    assert.deepEqual(JSON.parse(read('training-before-prototype-v1')), rows);
    const imported = JSON.parse(read('training'));
    assert.deepEqual(imported.people[0], original);
    imported.requests[0].status = 'approved';
    write(imported);
    assert.equal(importPrototype(db), false);
    assert.deepEqual(JSON.parse(read('training')), imported);
  } finally { db.close(); }
});

test('el prototipo conserva el plan, los expedientes y las ediciones de cada perfil entre lecturas', async () => {
  process.env.TQ_DEMO = '1';
  process.env.TQ_DEMO_DATA = 'prototipo';
  let saved;
  const store = {
    read: async () => structuredClone(saved ?? null),
    update: async (key, initial, change) => {
      const state = structuredClone(saved ?? initial);
      const result = change(state);
      saved = state;
      return structuredClone(result);
    }
  };
  const get = id => handleTraining({ method:'GET', parts:['snapshot'], actor:{ role:id === 'admin' ? 'admin' : 'employee', id }, store });
  const admin = await get('admin');
  assert.equal(admin.people.length, 6);
  assert.equal(admin.courses.length, 72);
  assert.equal(admin.pathways.length, 14);
  assert.equal(admin.requests.length, 7);
  assert.equal(admin.editions.filter(e => e.plan).length, 15);
  const leadership = admin.editions.find(e => e.courseId === 'gestion-equipos' && e.plan);
  assert.equal(leadership.hours, 30);
  assert.deepEqual(admin.enrollments.filter(r => r.editionId === leadership.id).map(r => [r.personId, r.attendance]), [['sara',100],['hugo-ventura',90],['celia',70]]);
  for (const [id, completed, total] of [['celia',3,5],['marta',2,6],['sara',3,7]]) {
    const view = await get(id);
    assert.equal(view.people.length, 1);
    assert.ok(view.pathways.some(p => p.completed === completed && p.total === total));
    assert.ok(view.enrollments.every(e => e.personId === id));
  }
  const irene = await get('irene-castro');
  assert.ok(irene.pathways.length > 0);
  const courseIds = new Set(admin.courses.map(c => c.id));
  const people = new Set(admin.people.map(p => p.id));
  const editionIds = new Set(admin.editions.map(e => e.id));
  for (const path of admin.pathways) assert.ok(path.courseIds.every(id => courseIds.has(id)));
  for (const row of [...admin.requests, ...admin.enrollments]) assert.ok(people.has(row.personId) && courseIds.has(row.courseId));
  assert.ok(admin.enrollments.every(row => editionIds.has(row.editionId)));
  saved.courses[0].title = 'Mi cambio';
  assert.equal((await get('admin')).courses[0].title, 'Mi cambio');
});
