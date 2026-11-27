'use strict';

// The web and API use domain objects. PostgreSQL stores one row per entity,
// with the original array order and any fields from earlier campus versions.
const trainingLists = ['people','courses','editions','enrollments','requests','pathways','practiceRecords'];
const roomKey = room => String(room.id ?? room.pin);
const keyOf = row => JSON.stringify([row.kind, row.parent, row.id]);

function encode(section, state) {
  const rows = [];
  const header = {...state};
  function put(kind, id, payload, pos = 0, parent = '') {
    if (id == null) throw Error('Falta el identificador de un registro de ' + kind);
    rows.push({kind, parent, id: String(id), pos, payload});
  }
  function list(name, kind, identify = item => item.id) {
    if (!Array.isArray(state[name])) return;
    header[name] = [];
    state[name].forEach((item, pos) => put(kind, identify(item), item, pos));
  }
  function dictionary(name, kind) {
    if (!state[name]) return;
    header[name] = {};
    for (const [id, item] of Object.entries(state[name])) put(kind, id, item);
  }
  if (section === 'training' || section === 'training-before-prototype-v1') {
    for (const name of trainingLists) {
      list(name, name, name === 'practiceRecords' ? row => JSON.stringify([row.personId,row.courseId]) : undefined);
    }
  } else if (section === 'game' || section === 'game-rehearsals') {
    list('quizzes', 'quizzes');
    header.sessions = [];
    (state.sessions || []).forEach((room, pos) => {
      const parent = roomKey(room);
      const {players, rounds, ...details} = room;
      put('rooms', parent, details, pos);
      players.forEach((player, index) => put('players', player.id, player, index, parent));
      rounds.forEach(({answers, ...round}, index) => {
        put('rounds', index, round, index, parent);
        answers.forEach((answer, ordinal) =>
          put('answers', JSON.stringify([index,answer.playerId]), {round:index, answer}, ordinal, parent));
      });
    });
  } else if (section === 'auth-v1' || section === 'auth-demo-v1') {
    dictionary('accounts','accounts');
    dictionary('sessions','logins');
    dictionary('attempts','attempts');
  } else if (section === 'web-push-devices') {
    dictionary('devices','devices');
  }
  put('header', '', header);
  return rows;
}

function decode(rows) {
  const header = rows.find(r => r.kind === 'header');
  if (!header) throw Error('Faltan los metadatos de la sección del campus.');
  const state = structuredClone(header.payload);
  const rooms = new Map();
  const sorted = [...rows].sort((a,b) => a.pos - b.pos || a.id.localeCompare(b.id));
  for (const row of sorted) {
    if (row.kind === 'rooms') {
      const room = {...row.payload, players:[], rounds:[]};
      rooms.set(row.id,room);
      state.sessions.push(room);
    } else if (trainingLists.includes(row.kind) || row.kind === 'quizzes') {
      state[row.kind].push(row.payload);
    } else if (['accounts','logins','attempts','devices'].includes(row.kind)) {
      Object.defineProperty(state[row.kind === 'logins' ? 'sessions' : row.kind],row.id,
        {value:row.payload,writable:true,enumerable:true,configurable:true});
    }
  }
  for (const row of sorted) {
    if (row.kind === 'players') rooms.get(row.parent).players.push(row.payload);
    if (row.kind === 'rounds') rooms.get(row.parent).rounds[row.pos] = {...row.payload, answers:[]};
  }
  for (const row of sorted) {
    if (row.kind === 'answers') rooms.get(row.parent).rounds[row.payload.round].answers.push(row.payload.answer);
  }
  // Mutating a domain object must never change the baseline used to compute a delta.
  return structuredClone(state);
}

const {isDeepStrictEqual} = require('node:util');
function differences(before, after, room) {
  const original = new Map(before.map(row => [keyOf(row),row]));
  const changes = [];
  for (const row of after) {
    const key = keyOf(row);
    const old = original.get(key);
    if (room && row.kind === 'rooms' && old) row.pos = old.pos;
    original.delete(key);
    if (!old || !isDeepStrictEqual(old,row)) changes.push(row);
  }
  const removed = [...original.values()].map(({kind,parent,id}) => ({kind,parent,id}));
  return {changes,removed};
}
module.exports = {encode,decode,differences};
