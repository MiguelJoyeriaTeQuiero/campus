'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {handleGame} = require('../server/game.cjs');
const {store} = require('../server/store.cjs');
const {activePersonIds} = require('../server/training.cjs');
const push = require('../server/web-push.cjs');

delete process.env.DATABASE_URL;
process.env.TQ_DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tq-demo-game-')), 'test.sqlite');
const host = {id: 'admin', role: 'admin'};
const celia = {id: 'celia', role: 'employee', name: 'Celia Ortega'};
const marta = {id: 'marta', role: 'employee', name: 'Marta'};
const openId = '3bf16ab2-f451-47a0-8d45-d901bac02001';
const finishedId = '3bf16ab2-f451-47a0-8d45-d901bac02002';

function fixture(scope, demo) {
  process.env.TQ_DEMO = demo ? '1' : '0';
  const db = {
    read: (name, initial) => store.read(scope + '-' + name, initial),
    update: (name, initial, transform) => store.update(scope + '-' + name, initial, transform)
  };
  const api = (method, route, actor = host, body = {}, token = '') =>
    handleGame({method, parts: route.split('/'), actor, body, token, store: db});
  return {db, api};
}

test('la demostración entrega invitaciones al censo activo y resultados verificables en ambos perfiles', async t => {
  const send = t.mock.method(push, 'sendGameInvitations', async () => {});
  const {db, api} = fixture('fresh', true);
  const [catalogue, roster, inbox, otherInbox] = await Promise.all([
    api('GET', 'quizzes'), api('GET', 'sessions'), api('GET', 'invitations', celia), api('GET', 'invitations', marta)
  ]);
  assert.equal(catalogue.quizzes.length, 4);
  assert.equal(roster.sessions.length, 2);
  assert.equal(inbox.invitations[0].sessionId, openId);
  assert.equal(inbox.invitations[0].canJoin, true);
  assert.deepEqual(otherInbox, inbox);
  const room = await api('GET', 'sessions/' + openId);
  const active = await activePersonIds(db);
  assert.equal(room.phase, 'lobby');
  assert.equal(room.invitedCount, active.length);
  assert.equal(room.playerCount, 0);
  assert.deepEqual((await api('GET', 'invitations', {id:'ajena', role:'employee'})).invitations, []);

  const podium = await api('GET', 'sessions/' + finishedId);
  assert.equal(podium.phase, 'podium');
  assert.deepEqual(podium.results.map(q => [q.correctCount, q.answeredCount]), [[3,3], [1,3], [2,2]]);
  assert.deepEqual(podium.ranking.map(p => [p.name, p.rank, p.correctCount, p.score]), [
    ['Celia Ortega', 1, 3, 2656], ['Marta', 2, 2, 1557], ['Sara Medina', 3, 1, 873]
  ]);
  for (const [actor, rank] of [[celia, 1], [marta, 2]]) {
    const history = (await api('GET', 'mine', actor)).sessions[0];
    assert.equal(history.id, finishedId);
    assert.equal(history.rank, rank);
    assert.equal(history.score, podium.ranking[rank - 1].score);
    const {token} = await api('POST', 'sessions/' + finishedId + '/join', actor);
    assert.equal((await api('GET', 'sessions/' + finishedId, actor, {}, token)).me.score, history.score);
  }
  assert.equal(send.mock.callCount(), 0);
});

test('la migración conserva el catálogo y las partidas existentes, incluso si RR. HH. modifica los ejemplos', async t => {
  const send = t.mock.method(push, 'sendGameInvitations', async () => {});
  const {db, api} = fixture('previous', false);
  const base = (await api('GET', 'quizzes')).quizzes[0];
  const own = (await api('POST', 'quizzes', host, {...base, title: 'Cuestionario propio'})).quiz;
  const original = await api('POST', 'sessions', host, {quizId: own.id});
  await api('DELETE', 'quizzes/' + base.id);
  const before = (await db.read('game', null)).sessions[0];
  process.env.TQ_DEMO = '1';
  await Promise.all([api('GET', 'invitations', celia), api('GET', 'quizzes'), api('GET', 'sessions')]);
  await api('PUT', 'quizzes/demo-relevo-turno', host, {...own, title:'Relevo personalizado'});
  await api('DELETE', 'quizzes/demo-inventario-equipo');
  const catalogue = (await api('GET', 'quizzes')).quizzes;
  assert.ok(catalogue.some(q => q.id === own.id));
  assert.ok(catalogue.some(q => q.title === 'Relevo personalizado'));
  assert.ok(!catalogue.some(q => [base.id, 'demo-inventario-equipo'].includes(q.id)));
  const state = await db.read('game', null);
  assert.equal(state.sessions.length, 3);
  assert.deepEqual(state.sessions.find(s => s.id === original.id), before);
  assert.equal((await api('GET', 'sessions/' + openId)).title, 'El relevo de turno');
  assert.equal(send.mock.callCount(), 0);
});

test('solo se renueva la sala de muestra vencida si nadie ha entrado ni la ha cerrado', async () => {
  for (const use of ['intacta', 'ocupada', 'cerrada']) {
    const {db, api} = fixture(use, true);
    await api('GET', 'sessions');
    if (use === 'ocupada') await api('POST', 'sessions/' + openId + '/join', celia);
    if (use === 'cerrada') await api('POST', 'sessions/' + openId + '/finish');
    const yesterday = Date.now() - 86400000;
    await db.update('game', {}, state => {state.sessions.find(s => s.id === openId).createdAt = yesterday;});
    const invites = (await api('GET', 'invitations', marta)).invitations;
    const room = (await api('GET', 'sessions')).sessions.find(s => s.id === openId);
    if (use === 'intacta') {
      assert.equal(invites.length, 1);
      assert.equal(room.phase, 'lobby');
      assert.ok(room.createdAt > yesterday);
    } else {
      assert.deepEqual(invites, []);
      assert.equal(room.phase, 'podium');
      assert.equal(room.createdAt, yesterday);
    }
  }
});

test('en empresa el juego arranca sin ejemplos de actividad ni escrituras de demostración', async () => {
  const {db, api} = fixture('company', false);
  assert.deepEqual((await api('GET', 'quizzes')).quizzes.map(q => q.id), ['en-el-mostrador', 'conoce-te-quiero']);
  assert.deepEqual((await api('GET', 'sessions')).sessions, []);
  assert.deepEqual((await api('GET', 'invitations', celia)).invitations, []);
  assert.deepEqual((await api('GET', 'mine', celia)).sessions, []);
  assert.equal(await db.read('game', null), null);
});
