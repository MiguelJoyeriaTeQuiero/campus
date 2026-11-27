'use strict';

const http = require('node:http');
const path = require('node:path');

async function start() {
  const mode = process.argv[2] || 'start';
  const demo = mode === 'demo' || mode === 'demo:lan';
  const development = mode === 'dev' || (demo && process.env.TQ_DEMO_PRODUCTION !== '1');
  const dir = path.resolve(__dirname, '..');
  process.chdir(dir);
  // Load the same local environment files as Next before constructing the API services.
  require('@next/env').loadEnvConfig(dir, development);
  if (demo) {
    process.env.TQ_DEMO = '1';
    process.env.TQ_DEMO_DATA ??= 'prototipo';
    process.env.TQ_LAN = mode === 'demo:lan' ? '1' : '0';
  }
  const demoActive = process.env.TQ_DEMO === '1';
  const host = demoActive ? (process.env.TQ_LAN === '1' ? '0.0.0.0' : '127.0.0.1') : (process.env.TQ_HOST || '127.0.0.1');
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto entre 1 y 65535.');
  process.env.NODE_ENV = development ? 'development' : 'production';
  process.env.TQ_DEMO_DEV_PORT = demo && development ? String(port) : '';
  process.env.NEXT_TELEMETRY_DISABLED ??= '1';
  const next = require('next');
  const nextApp = next({dev: development, dir, hostname: host, port, webpack: true});
  const { createBackend } = require('../server/backend.cjs');
  const backend = await createBackend();
  await nextApp.prepare();
  const handle = nextApp.getRequestHandler();
  const server = http.createServer((req, res) => {
    if (/^\/api(?:\/|\?|$)/.test(req.url)) {
      backend.handler(req, res);
      return;
    }
    // App Router exposes headers, so pass it the same transport address Nest uses.
    req.headers['x-tq-peer-address'] = req.socket.remoteAddress || '';
    Promise.resolve(handle(req,res)).catch(error => {
      console.error('[Campus web]',error.message);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  server.on('upgrade', nextApp.getUpgradeHandler());
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  console.log('Te Quiero Formación disponible en http://' + (host === '0.0.0.0' ? 'localhost' : host) + ':' + port);
  if (process.env.TQ_OPEN_BROWSER === '1' && process.platform === 'win32') {
    const opener = require('node:child_process').spawn('rundll32.exe', [
      'url.dll,FileProtocolHandler', 'http://localhost:' + port
    ], { detached: true, windowsHide: true, stdio: 'ignore' });
    opener.on('error', () => console.warn('Abre la dirección anterior en tu navegador.'));
    opener.unref();
  }
  if (demoActive && process.env.TQ_LAN === '1') {
    const nics = Object.values(require('node:os').networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal);
    for (const nic of nics) console.log('Campus para móviles de la misma red: http://' + nic.address + ':' + port + '/campus');
  }
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    server.close();
    await Promise.allSettled([nextApp.close(),backend.close()]);
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
start().catch(error=>{console.error('No se pudo iniciar el campus:',error.message);process.exit(1);});
