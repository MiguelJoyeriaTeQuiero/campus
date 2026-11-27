'use strict';

const { ECDH, createECDH, createHash, createPrivateKey, randomUUID, sign } = require('node:crypto');

const SETTINGS = 'web-push-vapid';
const DEVICES = 'web-push-devices';
const emptyDevices = { devices: {} };
const signatures = new Map();
const fail = (status, message) => Object.assign(new Error(message), { status });
const hash = value => createHash('sha256').update(value).digest('hex');

function publicOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search &&
      !url.hash && url.pathname === '/' ? url.origin : null;
  } catch { return null; }
}

function contact(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  if (/^mailto:[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/i.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function bytes(value, length) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, 'base64url');
  return decoded.length === length && decoded.toString('base64url') === value ? decoded : null;
}

function makeKeys() {
  const pair = createECDH('prime256v1');
  const publicKey = pair.generateKeys().toString('base64url');
  const scalar = Buffer.alloc(32);
  const secret = pair.getPrivateKey();
  secret.copy(scalar, scalar.length - secret.length);
  return { publicKey, privateKey: scalar.toString('base64url') };
}

function credentials(pair, subject) {
  const pub = bytes(pair.publicKey, 65);
  const priv = bytes(pair.privateKey, 32);
  if (!pub || pub[0] !== 4 || !priv || !subject) return null;
  try {
    const ec = createECDH('prime256v1');
    ec.setPrivateKey(priv);
    if (!ec.getPublicKey().equals(pub)) return null;
    const key = createPrivateKey({ format: 'jwk', key: {
      kty: 'EC', crv: 'P-256', d: pair.privateKey,
      x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url')
    } });
    return { publicKey: pair.publicKey, subject, key };
  } catch { return null; }
}

async function configuration(store) {
  if (process.env.TQ_PUSH_DISABLED === '1') return null;
  const origin = publicOrigin(process.env.TQ_PUBLIC_ORIGIN);
  const subject = contact(process.env.TQ_PUSH_SUBJECT || origin);
  if (!subject) return null;
  const publicKey = process.env.TQ_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.TQ_PUSH_VAPID_PRIVATE_KEY;
  if (publicKey || privateKey) return credentials({ publicKey, privateKey }, subject);
  if (!origin) return null;
  const existing = await store.read(SETTINGS, {});
  const pair = existing.publicKey ? existing : await store.update(SETTINGS, {}, state => {
    if (!state.publicKey) Object.assign(state, makeKeys());
    return { publicKey: state.publicKey, privateKey: state.privateKey };
  });
  return credentials(pair, subject);
}

function pushEndpoint(value) {
  if (typeof value !== 'string' || value.length > 3072 || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash || url.pathname === '/') return null;
    const host = url.hostname;
    const known = (host === 'fcm.googleapis.com' && /^\/(?:fcm\/send|wp)\/[^/]+$/.test(url.pathname)) ||
      (host === 'updates.push.services.mozilla.com' && /^\/wpush\/v[12]\/[^/]+$/.test(url.pathname)) ||
      (host.endsWith('.push.apple.com') && /^\/[^/]+$/.test(url.pathname)) ||
      (host.endsWith('.notify.windows.com') && /^\/w\/?$/.test(url.pathname) && url.searchParams.has('token'));
    return known ? url.href : null;
  } catch { return null; }
}

function subscriptionProof(subscription) {
  const browserKey = bytes(subscription?.keys?.p256dh, 65);
  const auth = bytes(subscription?.keys?.auth, 16);
  if (!browserKey || browserKey[0] !== 4 || !auth) throw fail(400, 'La suscripción del navegador no es válida.');
  try { ECDH.convertKey(browserKey, 'prime256v1'); }
  catch { throw fail(400, 'La clave del navegador no es válida.'); }
  return hash(Buffer.concat([browserKey, auth]));
}

function isCurrent(device, now) {
  return device && (device.expires == null || device.expires > now);
}

async function handlePush({ method, parts, body = {}, actor, store }) {
  if (!actor?.id || !['employee', 'admin'].includes(actor.role)) throw fail(401, 'Inicia sesión para continuar.');
  const action = parts.length === 1 ? parts[0] : '';
  if (method === 'GET' && action === 'config') {
    const config = await configuration(store);
    return { enabled: Boolean(config), publicKey: config?.publicKey ?? null };
  }
  if (actor.role !== 'employee') throw fail(403, 'Estos avisos corresponden a cuentas de empleados.');
  const registering = method === 'POST' && action === 'subscription';
  const checking = method === 'POST' && action === 'status';
  const removing = method === 'DELETE' && action === 'subscription';
  if (!registering && !checking && !removing) throw fail(404, 'No se ha encontrado el recurso.');
  const endpoint = pushEndpoint(registering ? body.subscription?.endpoint : body.endpoint);
  if (!endpoint) throw fail(400, 'El servicio de notificaciones de este navegador no es compatible.');
  const id = hash(endpoint);
  const owner = actor.id;
  if (removing) return store.update(DEVICES, emptyDevices, state => {
    if (state.devices[id]?.owner === owner) delete state.devices[id];
    return { subscribed: false };
  });
  const config = await configuration(store);
  const now = Date.now();
  if (checking) {
    if (!config) return { subscribed: false };
    const { devices } = await store.read(DEVICES, emptyDevices);
    const device = devices[id];
    return { subscribed: Boolean(isCurrent(device, now) && device.owner === owner && device.vapid === config.publicKey) };
  }
  if (!config) throw fail(503, 'Las notificaciones de dispositivo están desactivadas.');
  const proof = subscriptionProof(body.subscription);
  const expires = body.subscription.expirationTime ?? null;
  if (expires !== null && (!Number.isSafeInteger(expires) || expires <= now)) throw fail(400, 'La suscripción ha caducado.');
  return store.update(DEVICES, emptyDevices, state => {
    const previous = state.devices[id];
    if (isCurrent(previous, now) && previous.owner !== owner && previous.proof !== proof) {
      throw fail(409, 'Renueva la suscripción desde este navegador.');
    }
    for (const [key, device] of Object.entries(state.devices)) if (!isCurrent(device, now)) delete state.devices[key];
    if (previous?.owner !== owner && Object.values(state.devices).filter(device => device.owner === owner).length >= 20) {
      throw fail(429, 'Esta cuenta ya tiene veinte dispositivos registrados.');
    }
    state.devices[id] = { endpoint, owner, proof, expires, vapid: config.publicKey, revision: randomUUID() };
    return { subscribed: true };
  });
}

function authorization(config, audience, now) {
  const cacheKey = JSON.stringify([config.publicKey, config.subject, audience]);
  const previous = signatures.get(cacheKey);
  if (previous && now < previous.refreshAt) return previous.header;
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = encode({ typ: 'JWT', alg: 'ES256' }) + '.' +
    encode({ aud: audience, exp: Math.floor(now / 1000) + 8 * 3600, sub: config.subject });
  const sig = sign('sha256', Buffer.from(input), { key: config.key, dsaEncoding: 'ieee-p1363' });
  const header = 'vapid t=' + input + '.' + sig.toString('base64url') + ', k=' + config.publicKey;
  // Apple limits JWT renewal frequency. Reuse one per provider origin for up to six hours.
  if (signatures.size >= 128) signatures.delete(signatures.keys().next().value);
  signatures.set(cacheKey, { header, refreshAt: now + 6 * 3600_000 });
  return header;
}

async function sendGameInvitations({ store, recipientIds, fetchImpl = globalThis.fetch }) {
  if (!recipientIds?.length) return;
  const config = await configuration(store);
  if (!config) return;
  const recipients = new Set(recipientIds);
  const { devices } = await store.read(DEVICES, emptyDevices);
  const now = Date.now();
  const obsolete = [];
  const targets = [];
  for (const [id, device] of Object.entries(devices)) {
    if (!isCurrent(device, now) || !pushEndpoint(device.endpoint)) obsolete.push([id, device.revision]);
    else if (recipients.has(device.owner) && device.vapid === config.publicKey) targets.push([id, device]);
  }
  let cursor = 0;
  async function deliver() {
    while (cursor < targets.length) {
      const [id, device] = targets[cursor++];
      const audience = new URL(device.endpoint).origin;
      try {
        const response = await fetchImpl(device.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
          headers: { Authorization: authorization(config, audience, now), TTL: '120', Urgency: 'high', Topic: 'tq-invitaciones' } });
        if ([404, 410].includes(response.status)) obsolete.push([id, device.revision]);
        await response.body?.cancel();
      } catch { /* Cada dispositivo se entrega de forma independiente. La invitación persiste en el campus. */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, targets.length) }, deliver));
  if (obsolete.length) await store.update(DEVICES, emptyDevices, state => {
    for (const [id, revision] of obsolete) if (state.devices[id]?.revision === revision) delete state.devices[id];
  });
}

module.exports = { handlePush, sendGameInvitations };
