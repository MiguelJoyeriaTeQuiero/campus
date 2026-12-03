'use strict';

const http = require('node:http');
const path = require('node:path');
const {createHash} = require('node:crypto');

async function start() {
  const mode = process.argv[2] || 'start';
  const demo = mode === 'demo' || mode === 'demo:lan';
  const localBuild = process.env.TQ_LOCAL_PRODUCTION === '1' && mode !== 'dev';
  const development = !localBuild && (mode === 'dev' || (demo && process.env.TQ_DEMO_PRODUCTION !== '1'));
  const dir = path.resolve(__dirname, '..');
  process.chdir(dir);
  // Load the same local environment files as Next before constructing the API services.
  require('@next/env').loadEnvConfig(dir, development || localBuild);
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
  const server = http.createServer();
  const listen = () => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => { server.off('error', reject); resolve(); });
  });
  const preparing = (_req, res) => {
    res.writeHead(503, {'Retry-After':'2', 'Cache-Control':'no-store', 'Content-Type':'text/plain; charset=utf-8'});
    res.end('Preparando el campus…');
  };
  if (localBuild) {
    // Reserve this port and its build until shutdown, including across simultaneous launches.
    server.on('request', preparing);
    await listen();
    const slot = port + '-' + createHash('sha256').update(host).digest('hex').slice(0,12);
    process.env.TQ_LOCAL_BUILD_SLOT = slot;
    await require('./local-build.cjs').prepareLocalBuild(dir, slot);
  }
  const next = require('next');
  const nextApp = next({dev: development, dir, hostname: host, port, webpack: true});
  const { createBackend } = require('../server/backend.cjs');
  const backend = await createBackend();
  await nextApp.prepare();
  const handle = nextApp.getRequestHandler();
  server.off('request', preparing);
  server.on('request', (req, res) => {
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
  if (!localBuild) await listen();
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
