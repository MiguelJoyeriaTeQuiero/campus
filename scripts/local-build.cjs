'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {spawn} = require('node:child_process');

function sourceSignature(dir) {
  const hash = createHash('sha256');
  function add(relative) {
    const absolute = path.join(dir, relative);
    const stat = fs.statSync(absolute, {throwIfNoEntry:false});
    if (!stat) return;
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(absolute).sort()) add(path.join(relative, name));
    } else if (stat.isFile()) {
      hash.update(JSON.stringify([relative, stat.size]));
      hash.update(fs.readFileSync(absolute));
    }
  }
  for (const entry of ['app','pages','components','shared','server','public','next.config.js',
    'package.json','package-lock.json','node_modules/.package-lock.json','scripts/local-build.cjs',
    '.env','.env.local','.env.development','.env.development.local','.env.production','.env.production.local']) add(entry);
  hash.update(process.version);
  for (const key of Object.keys(process.env).filter(key => key.startsWith('NEXT_PUBLIC_')).sort()) {
    hash.update(JSON.stringify([key, process.env[key]]));
  }
  return hash.digest('hex');
}

function compile(dir) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'build', '--webpack'], {
      cwd:dir, stdio:'inherit', windowsHide:true,
    });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(Error('No se pudo preparar la versión local del campus.')));
  });
}

async function prepareLocalBuild(dir, slot) {
  const output = path.join(dir, '.next-dev', 'release-' + slot);
  const marker = path.join(output, 'tq-release.json');
  const buildId = path.join(output, 'BUILD_ID');
  let signature = sourceSignature(dir);
  if (fs.existsSync(marker) && fs.existsSync(buildId) && fs.existsSync(path.join(output, 'required-server-files.json'))) {
    const expected = JSON.stringify([signature, fs.readFileSync(buildId, 'utf8')]);
    if (fs.readFileSync(marker, 'utf8') === expected) return;
  }
  fs.rmSync(marker, {force:true});
  for (;;) {
    console.log('Preparando las pantallas del campus. Se reutilizarán en las próximas aperturas.');
    await compile(dir);
    const latest = sourceSignature(dir);
    if (latest === signature) break;
    signature = latest;
  }
  fs.writeFileSync(marker, JSON.stringify([signature, fs.readFileSync(buildId, 'utf8')]));
}

module.exports = {prepareLocalBuild};
