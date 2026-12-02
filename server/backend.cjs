'use strict';

require('reflect-metadata');
const { All, Controller, Module, Req, Res } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { ExpressAdapter } = require('@nestjs/platform-express');
const { campusOrigin, checkOrigin, statusError } = require('./request-origin.cjs');

function adaptRequest(req) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }
  const scheme = req.socket.encrypted ? 'https' : 'http';
  const origin = campusOrigin(scheme, headers.get('host'));
  return { headers, method: req.method, remoteAddress: req.socket.remoteAddress || '', url: origin + req.originalUrl };
}

class CampusApi {
  async handle(req, res) {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    try {
      const request = adaptRequest(req);
      checkOrigin(request);
      const method = request.method;
      const hasBody = Number(req.headers['content-length']) > 0 || req.headers['transfer-encoding'];
      if (!['GET','HEAD'].includes(method) && hasBody && !req.is('application/json')) {
        throw statusError(415, 'Envía los datos en formato JSON.');
      }
      const body = req.body ?? {};
      if (typeof body !== 'object' || body === null || Array.isArray(body)) throw statusError(400, 'El formulario no es válido.');
      const route = req.params.parts || [];
      const [area, ...parts] = Array.isArray(route) ? route : route.split('/');
      const { store } = require('./store.cjs');
      const { getActor, handleAuth } = require('./auth.cjs');
      const input = { method, parts, body, store, request };
      if (area === 'auth') {
        const result = await handleAuth(input);
        if (result.cookie) res.setHeader('Set-Cookie', result.cookie);
        return res.status(result.status ?? 200).json(result.data);
      }
      if (area !== 'game' && area !== 'training') throw statusError(404, 'La ruta solicitada no existe.');
      const actor = area === 'game' ? req.gameActor : await getActor(request, store);
      const handler = area === 'game' ? require('./game.cjs').handleGame : require('./training.cjs').handleTraining;
      const data = await handler({ ...input, actor, token: request.headers.get('x-player-token') || '' });
      if (area === 'training' && method === 'GET' && parts[0] === 'courses' && parts[2] === 'materials' && parts.length === 4) {
        res.set('Referrer-Policy','no-referrer');
        return res.redirect(302,data.href);
      }
      return res.json(data ?? {});
    } catch (error) {
      const code = Number(error.status || error.statusCode);
      const known = Number.isInteger(code) && code >= 400 && code <= 599;
      const status = known ? code : 500;
      if (!known) console.error('[Campus API]', error.name, error.code || '', error.message);
      const message = known ? error.message : 'No se pudo completar la operación.';
      return res.status(status).json({ error: message, message });
    }
  }
}
Controller('api')(CampusApi);
All(['', '*parts'])(CampusApi.prototype, 'handle', Object.getOwnPropertyDescriptor(CampusApi.prototype, 'handle'));
Req()(CampusApi.prototype, 'handle', 0);
Res()(CampusApi.prototype, 'handle', 1);

class CampusModule {}
Module({ controllers: [CampusApi] })(CampusModule);

async function createBackend() {
  const adapter = new ExpressAdapter();
  adapter.getInstance().disable('x-powered-by');
  adapter.getInstance().disable('etag');
  const app = await NestFactory.create(CampusModule, adapter, { logger: ['error', 'warn'], bodyParser: false });
  // Identificar la cuenta antes de procesar el cuerpo o consultar una partida.
  app.use('/api/game', async (req, res, next) => {
    try {
      const {store} = require('./store.cjs');
      const {getActor} = require('./auth.cjs');
      const {requireGameActor} = require('./game.cjs');
      req.gameActor = requireGameActor(await getActor(adaptRequest(req), store));
      next();
    } catch (error) {
      const status = error.status ?? 500;
      const message = status < 500 ? error.message : 'No se pudo completar la operación.';
      res.set('Cache-Control','no-store').set('X-Content-Type-Options','nosniff').status(status).json({error:message,message});
    }
  });
  app.useBodyParser('json', { limit: '1mb' });
  await app.init();
  return { handler: adapter.getInstance(), close: () => app.close() };
}

module.exports = { createBackend };
