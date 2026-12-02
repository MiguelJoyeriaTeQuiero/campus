'use strict';

const os = require('node:os');
const loopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);

function ipv4Addresses(externalOnly) {
  const addresses = new Set();
  for (const group of Object.values(os.networkInterfaces())) {
    for (const nic of group || []) {
      if (nic.family === 'IPv4' && !(externalOnly && nic.internal)) addresses.add(nic.address);
    }
  }
  return addresses;
}

function demoShareOrigins(validatedUrl) {
  if (process.env.TQ_DEMO !== '1' || process.env.TQ_LAN !== '1' || process.env.VERCEL) return;
  const url = new URL(validatedUrl);
  if (!loopbackHosts.has(url.hostname)) return;
  return Array.from(ipv4Addresses(true), address => {
    url.hostname = address;
    return url.origin;
  });
}

function statusError(status, message) {
  return Object.assign(new Error(message), { status });
}

function campusOrigin(scheme, host) {
  if (!host || /[@/\\\s?#]/.test(host)) throw statusError(400, 'Dirección del servidor no válida.');
  let origin;
  try { origin = new URL(scheme + '://' + host); }
  catch { throw statusError(400, 'Dirección del servidor no válida.'); }
  if (process.env.TQ_DEMO === '1') {
    if (!loopbackHosts.has(origin.hostname) && !(process.env.TQ_LAN === '1' && ipv4Addresses(false).has(origin.hostname))) {
      throw statusError(403, 'Usa la dirección local del campus.');
    }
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

module.exports = {campusOrigin, checkOrigin, demoShareOrigins, statusError};
