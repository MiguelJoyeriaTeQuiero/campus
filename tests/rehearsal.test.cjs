'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {handleGame} = require('../server/game.cjs');
const {store} = require('../server/store.cjs');
const push = require('../server/web-push.cjs');

delete process.env.DATABASE_URL;
process.env.TQ_DB_FILE = path.join(mkdtempSync(path.join(tmpdir(), 'tq-rehearsal-')), 'test.sqlite');

const host = {id: 'admin', role: 'admin', name: 'Personas'};
const otherHost = {id: 'otra-persona', role: 'admin', name: 'Otra persona'};
const employee = {id: 'celia', role: 'employee', name: 'Celia'};
const quizBody = {
  title: 'Inventario de práctica',
  questions: [
    {id: 'primera', text: '¿Cómo identificas la pieza?', options: ['Referencia', 'Posición'], correctIndex: 0, seconds: 20, explanation: 'Consulta la referencia.'},
    {id: 'segunda', text: '¿Qué debes registrar?', options: ['Un recuerdo', 'El recuento'], correctIndex: 1, seconds: 10, explanation: 'Anota el recuento.'}
  ]
};

function fixture(scope, demo = false) {
  process.env.TQ_DEMO = demo ? '1' : '0';
  const tables = new Set();
  const db = {
    read(name, initial) {
      tables.add(name);
      return store.read(scope + '-' + name, initial);
    },
    update(name, initial, transform) {
      tables.add(name);
      return store.update(scope + '-' + name, initial, transform);
    }
  };
  const api = (method, route, body = {}, actor = host) =>
    handleGame({method, parts: route.split('/'), body, actor, store: db});
  return {db, tables, api};
}

test('Personas ensaya a solas con reloj, voto, puntuación y podio sin generar actividad de empleados', async t => {
  const {api, tables} = fixture('individual');
  const send = t.mock.method(push, 'sendGameInvitations', async () => {});
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const {quiz} = await api('POST', 'quizzes', quizBody);
  const {id} = await api('POST', 'sessions', {mode: 'rehearsal', quizId: quiz.id, requestId: randomUUID()});
  const room = 'sessions/' + id;
  const advance = (fromPhase, questionIndex) => api('POST', room + '/advance', {fromPhase, questionIndex});
  const answer = (questionId, optionIndex) => api('POST', room + '/answer', {questionId, optionIndex});
  const first = await api('GET', room);
  assert.equal(first.mode, 'rehearsal');
  assert.equal(first.phase, 'question');
  assert.equal(first.questionIndex, 0);
  assert.equal(first.deadline, now + 20000);
  assert.equal(first.playerCount, 1);
  assert.equal(first.me.answered, false);
  assert.equal(first.me.score, 0);
  assert.equal(first.question.correctIndex, undefined);
  assert.equal(first.question.explanation, undefined);
  assert.deepEqual(first.ranking, []);

  now += 5000;
  assert.equal((await answer('primera', 0)).accepted, true);
  assert.equal((await answer('primera', 0)).duplicate, true);
  await assert.rejects(answer('primera', 1), {status: 409});
  const reveal = await api('GET', room);
  assert.equal(reveal.phase, 'reveal');
  assert.equal(reveal.question.correctIndex, 0);
  assert.equal(reveal.me.id, first.me.id);
  assert.equal(reveal.me.earned, 875);
  assert.equal(reveal.me.answered, true);
  assert.equal(reveal.answeredCount, 1);
  const ranking = await advance('reveal', 0);
  assert.equal(ranking.phase, 'ranking');
  assert.equal(ranking.ranking[0].id, first.me.id);
  assert.equal(ranking.ranking[0].score, 875);

  const next = await advance('ranking', 0);
  assert.equal(next.phase, 'question');
  assert.equal(next.question.id, 'segunda');
  assert.equal(next.question.correctIndex, undefined);
  assert.equal(next.deadline, now + 10000);
  now = next.deadline;
  assert.equal((await api('GET', room)).phase, 'reveal');
  await assert.rejects(answer('segunda', 1), {status: 409});
  await advance('reveal', 1);
  assert.equal((await advance('ranking', 1)).phase, 'podium');
  const podium = await api('GET', room);
  assert.deepEqual([podium.me.rank, podium.me.correctCount, podium.me.score], [1, 1, 875]);
  assert.deepEqual(podium.results.map(q => [q.correctCount, q.answeredCount]), [[1, 1], [0, 0]]);
  assert.deepEqual((await api('GET', 'sessions')).sessions, []);
  for (const actor of [employee, {...host, role: 'employee'}]) {
    assert.deepEqual((await api('GET', 'invitations', {}, actor)).invitations, []);
    assert.deepEqual((await api('GET', 'mine', {}, actor)).sessions, []);
  }
  assert.deepEqual([...tables], ['game']);
  assert.equal(send.mock.callCount(), 0);
});

test('el ensayo conserva la versión presentada y solo su anfitrión puede acceder', async t => {
  const {api, db} = fixture('source');
  const send = t.mock.method(push, 'sendGameInvitations', async () => {});
  await db.update('training', {people: []}, state => {state.people.push({...employee, active: true});});
  const {quiz} = await api('POST', 'quizzes', quizBody);
  const original = await api('POST', 'sessions', {quizId: quiz.id, requestId: randomUUID()});
  const originalState = (await db.read('game', {})).sessions.find(s => s.id === original.id);
  const before = (await api('GET', 'invitations', {}, employee)).invitations;
  assert.equal(before[0].sessionId, original.id);
  const pushCount = send.mock.callCount();
  await api('PUT', 'quizzes/' + quiz.id, {...quizBody, title: 'Edición posterior'});
  await api('DELETE', 'quizzes/' + quiz.id);
  const source = {mode: 'rehearsal', sourceSessionId: original.id, requestId: randomUUID()};
  await assert.rejects(api('POST', 'sessions', source, otherHost), {status: 404});
  await assert.rejects(api('POST', 'sessions', source, employee), {status: 403});
  const {id} = await api('POST', 'sessions', source);
  assert.notEqual(id, original.id);
  assert.equal((await api('POST', 'sessions', source)).id, id);
  const room = 'sessions/' + id;
  assert.equal((await api('GET', room)).title, quizBody.title);
  for (const actor of [otherHost, employee, {...host, role: 'employee'}]) {
    for (const [method, route, body] of [
      ['GET', room], ['GET', room + '/public'], ['POST', room + '/join'], ['POST', room + '/finish'],
      ['POST', room + '/answer', {questionId: 'primera', optionIndex: 0}]
    ]) {
      await assert.rejects(api(method, route, body, actor), {status: 404});
    }
  }
  await assert.rejects(api('POST', room + '/join'), {status: 403});
  await api('POST', room + '/answer', {questionId: 'primera', optionIndex: 1});
  assert.equal((await api('GET', room)).me.earned, 0);
  await api('POST', room + '/finish');
  const after = (await db.read('game', {})).sessions.find(s => s.id === original.id);
  assert.deepEqual(after, originalState);
  assert.deepEqual((await api('GET', 'sessions')).sessions.map(s => s.id), [original.id]);
  assert.deepEqual((await api('GET', 'invitations', {}, employee)).invitations, before);
  assert.equal(send.mock.callCount(), pushCount);
});

test('los reintentos identifican el modo, el origen y el anfitrión del ensayo', async () => {
  const {api} = fixture('retries');
  const {quiz} = await api('POST', 'quizzes', quizBody);
  const second = (await api('POST', 'quizzes', {...quizBody, title: 'Segundo cuestionario'})).quiz;
  const team = {quizId: quiz.id, requestId: randomUUID()};
  const original = await api('POST', 'sessions', team);
  const practice = {mode: 'rehearsal', quizId: quiz.id, requestId: randomUUID()};
  const [a, b] = await Promise.all([api('POST', 'sessions', practice), api('POST', 'sessions', practice)]);
  assert.equal(a.id, b.id);
  assert.notEqual((await api('POST', 'sessions', practice, otherHost)).id, a.id);
  await assert.rejects(api('POST', 'sessions', {...practice, quizId: second.id}), {status: 409});
  await assert.rejects(api('POST', 'sessions', {...team, mode: 'rehearsal'}), {status: 409});
  await assert.rejects(api('POST', 'sessions', {quizId: quiz.id, requestId: practice.requestId}), {status: 409});
  await assert.rejects(api('POST', 'sessions', {mode: 'rehearsal', sourceSessionId: original.id, requestId: practice.requestId}), {status: 409});
  await assert.rejects(api('POST', 'sessions', {mode: 'rehearsal', requestId: randomUUID()}), {status: 400});
  await assert.rejects(api('POST', 'sessions', {...practice, sourceSessionId: original.id, requestId: randomUUID()}), {status: 400});
});

test('en demo se puede ensayar desde Personas sin consumir la invitación de Celia', async t => {
  const {api} = fixture('demo', true);
  const send = t.mock.method(push, 'sendGameInvitations', async () => {});
  const {invitations} = await api('GET', 'invitations', {}, employee);
  const original = invitations.find(i => i.phase === 'lobby' && i.canJoin);
  assert.ok(original);
  const {id} = await api('POST', 'sessions', {mode: 'rehearsal', sourceSessionId: original.sessionId, requestId: randomUUID()});
  const current = await api('GET', 'sessions/' + id);
  assert.equal(current.phase, 'question');
  assert.equal(current.playerCount, 1);
  assert.equal(current.title, original.title);
  assert.deepEqual((await api('GET', 'invitations', {}, employee)).invitations, invitations);
  assert.equal(send.mock.callCount(), 0);
});

test('solo abrir otro ensayo retira las prácticas que ya cumplieron doce horas', async t => {
  const {api, db} = fixture('retention');
  const start = Date.now();
  let now = start;
  t.mock.method(Date, 'now', () => now);
  const {quiz} = await api('POST', 'quizzes', quizBody);
  const practice = () => ({mode: 'rehearsal', quizId: quiz.id, requestId: randomUUID()});
  const team = () => api('POST', 'sessions', {quizId: quiz.id, requestId: randomUUID()});
  const roomIds = async () => (await db.read('game', {})).sessions.map(s => s.id).sort();
  const expired = await api('POST', 'sessions', practice());
  const expiredFinished = await api('POST', 'sessions', practice());
  await api('POST', 'sessions/' + expiredFinished.id + '/finish');
  const expiredTeam = await team();
  const finishedTeam = await team();
  await api('POST', 'sessions/' + finishedTeam.id + '/finish');

  now += 1;
  const pendingKey = practice();
  const recent = await api('POST', 'sessions', pendingKey);
  await api('POST', 'sessions/' + recent.id + '/finish');
  now = start + 12 * 3600000;
  const originalIds = await roomIds();
  assert.equal((await api('GET', 'sessions/' + expired.id)).phase, 'podium');
  await assert.rejects(api('POST', 'sessions', {mode: 'rehearsal', sourceSessionId: randomUUID()}), {status: 404});
  assert.equal((await api('POST', 'sessions', pendingKey)).id, recent.id);
  assert.deepEqual(await roomIds(), originalIds);
  const newTeam = await team();
  assert.deepEqual(await roomIds(), [...originalIds, newTeam.id].sort());

  const next = await api('POST', 'sessions', practice());
  assert.deepEqual(await roomIds(), [recent.id, expiredTeam.id, finishedTeam.id, newTeam.id, next.id].sort());
  await assert.rejects(api('GET', 'sessions/' + expired.id), {status: 404});
  await assert.rejects(api('GET', 'sessions/' + expiredFinished.id), {status: 404});
  assert.equal((await api('POST', 'sessions', pendingKey)).id, recent.id);
});
