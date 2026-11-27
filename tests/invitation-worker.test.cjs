'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');

const worker = readFileSync(require.resolve('../public/campus-avisos.js'), 'utf8');
const origin = 'https://campus.example';
function harness() {
  const events = {}, notifications = [], urls = [], receipts = new Map();
  const model = { subscribed: true, invitations: [], inboxReads: 0 };
  const self = {
    location: { origin }, addEventListener: (key, handler) => { events[key] = handler; },
    registration: {
      pushManager: { getSubscription: async () => ({ endpoint: 'https://push.example/device' }) },
      showNotification: async (title, options) => {
        notifications.push({ title, ...options, close() { this.closed = true; } });
      },
      getNotifications: async () => notifications,
    },
    clients: { matchAll: async () => [], openWindow: async url => urls.push(url) },
  };
  const caches = {
    open: async () => ({
      match: async key => receipts.get(key)?.clone(),
      put: async (key, response) => receipts.set(key, response),
    }),
    delete: async () => receipts.clear(),
  };
  const fetch = async (url, opts) => {
    assert.equal(opts.credentials, 'same-origin');
    if (url.endsWith('/push/status')) {
      assert.equal(JSON.parse(opts.body).endpoint, 'https://push.example/device');
      return Response.json({ subscribed: model.subscribed });
    }
    assert.equal(url, '/api/game/invitations');
    model.inboxReads++;
    return Response.json({ invitations: model.invitations });
  };
  vm.runInNewContext(worker, { self, caches, fetch, Response, URL });
  function event(name, opts = {}) {
    let pending;
    events[name]({ ...opts, waitUntil: promise => { pending = promise; } });
    return pending;
  }
  return { event, model, notifications, urls, receipts };
}

test('el dispositivo abre una invitación personal por sala y omite enviadas, cerradas y ya aceptadas', async () => {
  const { event, model, notifications, urls } = harness();
  const room = (title, canJoin = true, joined = false) => ({ sessionId: randomUUID(), title, canJoin, joined });
  const a = room('Producto'), b = room('Equipo');
  model.invitations = [a, b, room('Cerrada', false), room('Ya dentro', true, true)];
  await Promise.all([event('push'), event('push')]);
  assert.equal(notifications.length, 2);
  await event('notificationclick', { notification: notifications[0] });
  assert.equal(notifications[0].closed, true);
  assert.deepEqual(urls, [origin + '/directo/jugar/' + a.sessionId]);
});

test('el aviso de un dispositivo compartido requiere la cuenta vinculada y se limpia al salir', async () => {
  const { event, model, notifications, receipts, urls } = harness();
  model.invitations = [{ sessionId: randomUUID(), canJoin: true, title: 'Taller' }];
  model.subscribed = false;
  await event('push');
  assert.equal(model.inboxReads, 0);
  model.subscribed = true;
  await event('push');
  await event('message', { data: { type: 'tq-clear-invitations' } });
  assert.equal(notifications[0].closed, true);
  assert.equal(receipts.size, 0);
  await event('notificationclick', { notification: { data: { sessionId: 'https://unrelated.example' }, close() {} } });
  assert.deepEqual(urls, [origin + '/directo']);
});
