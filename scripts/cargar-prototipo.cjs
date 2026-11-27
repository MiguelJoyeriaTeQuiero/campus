'use strict';

// Explicit, one-time import into the local Windows campus. Authentication and other stores are independent.
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const prototype = require('../server/prototype-data.json');
const collections = Object.keys(prototype);
const fold = value => String(value).trim().normalize('NFC').toLowerCase();

// This is opt-in for one named local training account. Its sample history
// is separate from the prototype's original attendance sheets and costs.
function populateStudent(state, personId) {
  const person = state.people.find(item => item.id === personId);
  if (!person?.active) throw Error('Selecciona una ficha activa del campus local.');
  if (person.prototypeLearner) return false;
  if (!state.prototypeSample) throw Error('Carga primero el prototipo en este campus.');
  if (prototype.people.some(p => p.id === personId)) throw Error('Este perfil ya pertenece al prototipo original.');
  if (!person.position) throw Error('Indica el puesto de la cuenta de prueba antes de cargar el itinerario.');
  const model = prototype.people.find(p => p.id === 'celia');
  const sourceRows = prototype.enrollments.filter(row => row.personId === model.id);
  const prefix = 'muestra-' + person.id + '-';
  for (const row of sourceRows) {
    const source = prototype.editions.find(e => e.id === row.editionId);
    const existing = state.editions.find(e => e.id === source.id);
    if (!existing || !state.courses.some(c => c.id === source.courseId)) throw Error('Falta una formación del ejemplo de tienda.');
    if (state.enrollments.some(e => e.personId === personId && e.editionId === existing.id)) continue;
    let edition = existing;
    const filled = state.enrollments.filter(e => e.editionId === existing.id).length;
    if (source.status !== 'planned' || existing.status !== 'planned' || filled >= existing.capacity) {
      edition = {...structuredClone(source), id:prefix + source.id, title:source.title + ' · Ejemplo de tienda',
        center:person.center || source.center, capacity:1, cost:0, actualCost:null};
      delete edition.plan;
      state.editions.push(edition);
    }
    state.enrollments.push({...row, id:edition.id + ':' + person.id, editionId:edition.id, personId:person.id,
      evidence:row.accredited ? 'Ejemplo del prototipo · ' + row.evidence : row.evidence, prototypeExample:true});
  }
  for (const source of prototype.pathways.filter(p => p.position === model.position && p.level === model.level)) {
    const alreadyAssigned = state.pathways.some(p => [p.position, ...(p.positionAliases || [])].some(v => fold(v) === fold(person.position)) &&
      (!p.level || fold(p.level) === fold(person.level)) && p.courseIds.length === source.courseIds.length && source.courseIds.every(id => p.courseIds.includes(id)));
    if (!alreadyAssigned) {
      const {positionAliases, ...path} = source;
      state.pathways.push({...path, id:prefix + source.id, position:person.position, level:person.level || '',
        title:person.position + ' · ' + source.title.split(' · ').at(-1)});
    }
  }
  for (const request of prototype.requests.filter(r => r.personId === model.id)) {
    if (!state.requests.some(r => r.personId === personId && r.courseId === request.courseId)) {
      state.requests.push({...request, id:prefix + request.id, personId, prototypeExample:true});
    }
  }
  const {awards, recommendations, priorLearning} = model.career;
  person.career = {awards:structuredClone(awards), recommendations:structuredClone(recommendations), priorLearning, ...person.career};
  person.prototypeLearner = true;
  return true;
}

function importStudent(db, personId) {
  db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
  try {
    const row = db.prepare('SELECT value FROM campus_state WHERE name=?').get('training');
    if (!row) throw Error('Carga primero el prototipo.');
    const state = JSON.parse(row.value);
    const changed = populateStudent(state, personId);
    if (changed) db.prepare('UPDATE campus_state SET value=? WHERE name=?').run(JSON.stringify(state), 'training');
    db.exec('COMMIT');
    return changed;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function importPrototype(db) {
  db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS campus_state (name TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const row = db.prepare('SELECT value FROM campus_state WHERE name = ?').get('training');
    const state = row ? JSON.parse(row.value) : Object.fromEntries(collections.map(key => [key, []]));
    if (state.prototypeSample === 1) {
      db.exec('COMMIT');
      return false;
    }
    for (const key of collections) {
      const ids = new Set(state[key].map(item => item.id));
      if (prototype[key].some(item => ids.has(item.id))) throw Error('Ya existe un identificador del prototipo en ' + key + '.');
    }
    for (const [collection, field] of [['people','email'], ['courses','code']]) {
      const used = new Set(state[collection].map(row => fold(row[field])));
      if (prototype[collection].some(row => used.has(fold(row[field])))) throw Error('Ya existe un valor de ' + field + ' del prototipo en ' + collection + '.');
    }
    if (row) db.prepare('INSERT INTO campus_state (name,value) VALUES (?,?)').run('training-before-prototype-v1', row.value);
    for (const key of collections) state[key].push(...prototype[key]);
    state.prototypeSample = 1;
    db.prepare('INSERT INTO campus_state (name,value) VALUES (?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value').run('training', JSON.stringify(state));
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
if (require.main === module) {
  const { mkdirSync } = require('node:fs');
  const directory = path.resolve(__dirname, '..', 'data');
  mkdirSync(directory, { recursive:true });
  const db = new DatabaseSync(path.join(directory, 'campus.sqlite'));
  try {
    const args = process.argv.slice(2);
    if (!args.length) {
      console.log(importPrototype(db) ? 'Datos del prototipo cargados. Actualiza el inicio del campus.' : 'Esta copia del campus ya tiene los datos del prototipo.');
    } else if (args.length === 2 && args[0] === '--estudiante') {
      console.log(importStudent(db, args[1]) ? 'Recorrido de tienda cargado en la cuenta de prueba.' : 'Esta cuenta ya tiene su recorrido de ejemplo.');
    } else throw Error('Usa --estudiante seguido del identificador de la ficha de prueba.');
  } finally { db.close(); }
}
module.exports = { importPrototype, importStudent };
