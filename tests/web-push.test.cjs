'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createECDH, createPublicKey, randomBytes, verify } = require('node:crypto');
const { handlePush, sendGameInvitations } = require('../server/web-push.cjs');

const settings = ['TQ_PUBLIC_ORIGIN', 'TQ_PUSH_DISABLED', 'TQ_PUSH_SUBJECT', 'TQ_PUSH_VAPID_PUBLIC_KEY', 'TQ_PUSH_VAPID_PRIVATE_KEY'];
const saved = Object.fromEntries(settings.map(key => [key, process.env[key]]));
test.beforeEach(() => {
  for (const key of settings) delete process.env[key];
  process.env.TQ_PUBLIC_ORIGIN = 'https://campus.example.test';
});
test.afterEach(() => {
  for (const key of settings) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const employee = { id: 'empleada-1', role: 'employee' };
const colleague = { id: 'empleada-2', role: 'employee' };
const manager = { id: 'responsable', role: 'admin' };

function context() {
  const data = new Map();
  const store = {
    async read(name, initial) { return structuredClone(data.get(name) ?? initial); },
    async update(name, initial, edit) {
      const next = structuredClone(data.get(name) ?? initial);
      const result = edit(next);
      data.set(name, next);
      return structuredClone(result);
    }
  };
  const call = (method, route, body = {}, actor = employee) => handlePush({ method, parts: [route], body, actor, store });
  const register = (subscription, actor) => call('POST', 'subscription', { subscription }, actor);
  const status = async (subscription, actor) => (await call('POST', 'status', { endpoint: subscription.endpoint }, actor)).subscribed;
  return { store, call, register, status };
}

function subscription(endpoint) {
  const curve = createECDH('prime256v1');
  return { endpoint, expirationTime: null, keys: {
    p256dh: curve.generateKeys().toString('base64url'), auth: randomBytes(16).toString('base64url')
  } };
}

test('HTTPS inicializa VAPID una vez, publica solo la clave pública y admite desactivación y claves explícitas', async () => {
  const { call } = context();
  const simultaneous = await Promise.all(Array.from({ length: 8 }, () => call('GET', 'config')));
  const first = simultaneous[0];
  assert.equal(first.enabled, true);
  assert.deepEqual(Object.keys(first).sort(), ['enabled', 'publicKey']);
  assert.equal(Buffer.from(first.publicKey, 'base64url').length, 65);
  assert.ok(simultaneous.every(result => result.publicKey === first.publicKey));
  process.env.TQ_PUSH_DISABLED = '1';
  assert.deepEqual(await call('GET', 'config'), {enabled:false,publicKey:null});
  delete process.env.TQ_PUSH_DISABLED;
  process.env.TQ_PUBLIC_ORIGIN = 'http://red-interna.test';
  assert.equal((await call('GET', 'config')).enabled, false);
  const override = createECDH('prime256v1');
  process.env.TQ_PUSH_VAPID_PUBLIC_KEY = override.generateKeys().toString('base64url');
  const privateBytes = Buffer.alloc(32);
  override.getPrivateKey().copy(privateBytes, 32 - override.getPrivateKey().length);
  process.env.TQ_PUSH_VAPID_PRIVATE_KEY = privateBytes.toString('base64url');
  process.env.TQ_PUSH_SUBJECT = 'mailto:personas@example.test';
  assert.equal((await call('GET','config',{},manager)).publicKey, process.env.TQ_PUSH_VAPID_PUBLIC_KEY);
  process.env.TQ_PUSH_VAPID_PRIVATE_KEY = randomBytes(32).toString('base64url');
  assert.equal((await call('GET','config')).enabled,false);
});

test('en equipo compartido solo el titular puede consultar o borrar su suscripción; cambiarla requiere prueba del navegador', async () => {
  const { call, register, status } = context();
  const sub = subscription('https://fcm.googleapis.com/fcm/send/cuenta-prueba');
  await assert.rejects(call('GET', 'config', {}, null), {status:401});
  await assert.rejects(register(sub,manager), {status:403});
  await register(sub,employee);
  await call('DELETE','subscription',{endpoint:sub.endpoint},colleague);
  assert.equal(await status(sub,colleague),false);
  assert.equal(await status(sub,employee),true);
  await assert.rejects(register(subscription(sub.endpoint),colleague), {status:409});
  await register(sub,colleague);
  assert.equal(await status(sub,employee),false);
  assert.equal(await status(sub,colleague),true);
  await call('DELETE','subscription',{endpoint:sub.endpoint},employee);
  assert.equal(await status(sub,colleague),true);
  await call('DELETE','subscription',{endpoint:sub.endpoint},colleague);
  assert.equal(await status(sub,colleague),false);
});

test('solo se envía a destinatarios inscritos, con señal vacía, JWT ES256 verificable y sin seguir redirecciones', async () => {
  const { store, call, register, status } = context();
  const a = subscription('https://web.push.apple.com/ejemplo-A');
  const b = subscription('https://updates.push.services.mozilla.com/wpush/v2/ejemplo-B');
  await register(a,employee);
  await register(b,colleague);
  for (const endpoint of ['https://127.0.0.1/x','http://fcm.googleapis.com/fcm/send/x','https://fcm.googleapis.com:444/fcm/send/x',
    'https://updates.push.services.mozilla.com.otro.test/wpush/v2/x','https://usuario@web.push.apple.com/x','https://fcm.googleapis.com/otra-api']) {
    await assert.rejects(register({...a, endpoint},employee), {status:400});
  }
  await assert.rejects(register({...a,expirationTime:1},employee), {status:400});
  const config = await call('GET','config');
  const point = Buffer.from(config.publicKey,'base64url');
  const key = createPublicKey({format:'jwk', key:{kty:'EC',crv:'P-256',x:point.subarray(1,33).toString('base64url'),y:point.subarray(33).toString('base64url')}});
  const sent = [];
  const fetchImpl = async (url, options) => {sent.push({url,options});return new Response(null,{status:201});};
  await sendGameInvitations({store,recipientIds:[employee.id],fetchImpl});
  await sendGameInvitations({store,recipientIds:[employee.id],fetchImpl});
  assert.equal(sent.length,2);
  const [{ url, options }] = sent;
  assert.equal(url,a.endpoint);
  assert.equal(options.method,'POST');
  assert.equal(options.body,undefined);
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.Authorization,sent[1].options.headers.Authorization);
  assert.ok(Number(options.headers.TTL)>0);
  const [,token,publicKey] = options.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(publicKey,config.publicKey);
  const [header,payload,signature] = token.split('.');
  assert.equal(JSON.parse(Buffer.from(header,'base64url')).alg,'ES256');
  const claims=JSON.parse(Buffer.from(payload,'base64url'));
  assert.equal(claims.aud,'https://web.push.apple.com');
  assert.equal(new URL(claims.sub).origin,process.env.TQ_PUBLIC_ORIGIN);
  assert.ok(claims.exp > Date.now()/1000 && claims.exp < Date.now()/1000+86400);
  assert.ok(verify('sha256',Buffer.from(header+'.'+payload),{key,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64url')));
  await sendGameInvitations({store,recipientIds:[employee.id],fetchImpl:async () => {throw Error('sin conexión');}});
  assert.equal(await status(a,employee),true);
});

test('se retiran suscripciones caducadas sin borrar altas concurrentes ni convertir fallos transitorios en bajas', async () => {
  const { store, register, status } = context();
  const old = subscription('https://fcm.googleapis.com/wp/dispositivo1');
  const renewed = subscription('https://web.push.apple.com/dispositivo2');
  await register(old,employee);
  await register(renewed,employee);
  const fetchImpl = async url => {
    if (url === renewed.endpoint) await register(renewed,colleague);
    return new Response(null,{status:410});
  };
  await sendGameInvitations({store,recipientIds:[employee.id],fetchImpl});
  assert.equal(await status(old,employee),false);
  assert.equal(await status(renewed,colleague),true);
  await sendGameInvitations({store,recipientIds:[colleague.id],fetchImpl:async()=>new Response(null,{status:503})});
  assert.equal(await status(renewed,colleague),true);
});
