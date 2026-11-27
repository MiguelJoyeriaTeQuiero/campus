'use strict';

const {getActor} = require('./auth.cjs');
const {handleGame, requireGameActor} = require('./game.cjs');
const {campusOrigin, checkOrigin, statusError} = require('./request-origin.cjs');
const {store} = require('./store.cjs');

const maxBodyBytes = 16 * 1024;
const responseHeaders = {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'};

async function readCommand(request) {
  if (!request.body) return {};
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw statusError(415, 'Envía los datos en formato JSON.');
  }
  if (Number(request.headers.get('content-length')) > maxBodyBytes) throw statusError(413, 'La solicitud es demasiado grande.');
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBodyBytes) {
        await reader.cancel();
        throw statusError(413, 'La solicitud es demasiado grande.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try { return JSON.parse(Buffer.concat(chunks, total).toString('utf8')); }
  catch { throw statusError(400, 'El contenido de la solicitud no es válido.'); }
}

async function rehearsalRequest(request, parts = []) {
  try {
    const url = new URL(request.url);
    // Next can normalise a loopback URL to localhost. The browser uses the incoming Host.
    const origin = campusOrigin(url.protocol.slice(0, -1), request.headers.get('host') || url.host);
    const context = {
      headers: request.headers, method: request.method, url: origin + url.pathname,
      remoteAddress: request.headers.get('x-tq-peer-address') || ''
    };
    checkOrigin(context);
    const actor = requireGameActor(await getActor(context, store));
    if (actor.role !== 'admin') throw statusError(403, 'Esta acción corresponde al equipo de Personas.');
    const body = request.method === 'POST' ? await readCommand(request) : {};
    const result = await handleGame({method: request.method, parts: ['rehearsals', ...parts], body, store, actor, request: context});
    return Response.json(result, {headers: responseHeaders});
  } catch (error) {
    const status = Number(error.status ?? error.statusCode);
    const known = Number.isInteger(status) && status >= 400 && status <= 599;
    if (!known) console.error('[Campus ensayo]', error.name, error.message);
    const message = known ? error.message : 'No se pudo completar la operación.';
    return Response.json({error: message, message}, {status: known ? status : 500, headers: responseHeaders});
  }
}

module.exports = {rehearsalRequest};
