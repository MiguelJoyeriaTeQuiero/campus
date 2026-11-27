'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {handleAuth} = require('../server/auth.cjs');
const {store} = require('../server/store.cjs');
const {rehearsalRequest} = require('../server/rehearsal-request.cjs');

process.env.TQ_DEMO = '1';
process.env.TQ_DB_FILE = path.join(mkdtempSync(path.join(tmpdir(), 'tq-ensayo-web-')), 'test.sqlite');
delete process.env.DATABASE_URL;

async function login(profile) {
  const request = {remoteAddress: '127.0.0.1', headers: new Headers()};
  const result = await handleAuth({method:'POST', parts:['demo'], body:{profile}, request, store});
  return result.cookie.split(';')[0];
}

function request(parts, cookie, body, options = {}) {
  const {method = body === undefined ? 'GET' : 'POST', headers = {}} = options;
  const req = new Request('http://localhost:3211/directo/ensayos/api/' + parts.join('/'), {
    method, headers: {host:'127.0.0.1:3211', origin:'http://127.0.0.1:3211',
      'x-tq-peer-address':'127.0.0.1', 'content-type':'application/json', cookie, ...headers},
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
  return rehearsalRequest(req, parts);
}

test('el enlace de una sala existente abre un ensayo privado aunque el servidor de equipo solo conozca el formato anterior', async () => {
  const cookie = await login('admin');
  const employee = await login('celia');
  const {handleGame} = require('../server/game.cjs');
  const actor = {id:'admin', role:'admin', name:'Personas'};
  const {quizzes} = await handleGame({method:'GET', parts:['quizzes'], actor, store});
  const room = await handleGame({method:'POST', parts:['sessions'], body:{quizId:quizzes[0].id}, actor, store});
  const original = await store.read('game', null);
  const data = {sourceSessionId:room.id, requestId:randomUUID(), mode:'team'};
  assert.equal((await request([], '', data)).status, 401);
  assert.equal((await request([], employee, data)).status, 403);

  const created = await request([], cookie, data);
  assert.equal(created.status, 200);
  const {id} = await created.json();
  assert.notEqual(id, room.id);
  assert.equal((await (await request([], cookie, data)).json()).id, id);
  assert.equal((await request([id], employee)).status, 403);
  assert.equal((await request([room.id], cookie)).status, 404);
  assert.equal((await request([room.id,'finish'], cookie, {})).status, 404);
  assert.equal((await request([id, 'join'], cookie, {})).status, 404);
  assert.equal((await request([id], cookie, {})).status, 405);
  const first = await (await request([id], cookie)).json();
  assert.equal(first.sourceSessionId, room.id);
  assert.equal(first.mode, 'rehearsal');
  assert.equal(first.phase, 'question');
  assert.equal(first.playerCount, 1);
  assert.equal(Object.hasOwn(first.question, 'correctIndex'), false);
  const answered = await request([id,'answer'], cookie, {questionId:first.question.id, optionIndex:0});
  assert.equal(answered.status, 200);
  assert.equal((await (await request([id,'advance'], cookie, {fromPhase:'reveal',questionIndex:0})).json()).phase,'ranking');
  assert.equal((await (await request([id,'finish'], cookie, {})).json()).phase,'podium');
  assert.deepEqual(await store.read('game',null), original);
  const privateData = await store.read('game-rehearsals',null);
  assert.deepEqual(privateData.sessions.map(session => session.id), [id]);
});

test('el ensayo exige una petición JSON del propio campus y comprueba el tamaño del cuerpo recibido', async () => {
  const cookie = await login('admin');
  const original = await store.read('game-rehearsals',null);
  assert.equal((await request([], cookie, {}, {headers:{origin:'https://otro.example'}})).status,403);
  assert.equal((await request([], cookie, {}, {headers:{'sec-fetch-site':'cross-site'}})).status,403);
  assert.equal((await request([], cookie, {}, {headers:{'x-tq-peer-address':'192.0.2.1'}})).status,401);
  assert.equal((await request([], cookie, {}, {headers:{'content-type':'text/plain'}})).status,415);
  assert.equal((await request([], cookie, '{')).status,400);
  assert.equal((await request([], cookie, [])).status,400);
  assert.equal((await request([], cookie, {quizId:'x'.repeat(20000)})).status,413);
  assert.deepEqual(await store.read('game-rehearsals',null), original);
});
