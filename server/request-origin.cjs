'use strict';

const { networkInterfaces } = require('node:os');

function statusError(status, message) {
  return Object.assign(new Error(message), { status });
}

function campusOrigin(scheme, host) {
  if (!host || /[@/\\\s?#]/.test(host)) throw statusError(400, 'Dirección del servidor no válida.');
  let origin;
  try { origin = new URL(scheme + '://' + host); }
  catch { throw statusError(400, 'Dirección del servidor no válida.'); }
  if (process.env.TQ_DEMO === '1') {
    const local = new Set(['127.0.0.1', 'localhost', '[::1]']);
    if (process.env.TQ_LAN === '1') {
      for (const addresses of Object.values(networkInterfaces())) {
        for (const nic of addresses || []) if (nic.family === 'IPv4') local.add(nic.address);
      }
    }
    if (!local.has(origin.hostname)) throw statusError(403, 'Usa la dirección local del campus.');
  }
  return origin.origin;
}

function checkOrigin(request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    throw statusError(403, 'Abre la plataforma desde su propia dirección.');
  }
  const origin = request.headers.get('origin');
  if (!origin) return;
  if (origin === new URL(request.url).origin || origin === process.env.TQ_PUBLIC_ORIGIN?.replace(/\/$/, '')) return;
  throw statusError(403, 'El origen de la solicitud no está permitido.');
}

module.exports = {campusOrigin, checkOrigin, statusError};
