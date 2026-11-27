'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const readline = require('node:readline/promises');
const {Writable} = require('node:stream');
const {loadEnvConfig} = require('@next/env');
const {rpc} = require('../server/supabase-store.cjs');

const directory = path.resolve(__dirname, '..');
const envFile = path.join(directory, '.env.local');
const probe = () => rpc('tq_read', {p_space:'campus', p_section:'connection-check', p_room:null});
const keyLine = /^(?:[ \t]*(?:export[ \t]+)?SUPABASE_SECRET_KEY[ \t]*=)[^\r\n]*/gm;

async function askForKey() {
  if (!process.stdin.isTTY) throw Error('Abre Abrir-Campus.cmd en tu PC para introducir la clave de forma privada.');
  const silent = new Writable({write(_chunk, _encoding, done) { done(); }});
  const prompt = readline.createInterface({input:process.stdin, output:silent, terminal:true, historySize:0});
  process.stdout.write('Pega la clave sb_secret_ y pulsa Intro (se oculta al escribir): ');
  try {
    return (await prompt.question('')).trim();
  } finally {
    prompt.close();
    process.stdout.write('\n');
  }
}

function saveKey(key) {
  const previous = fs.existsSync(envFile) ? fs.readFileSync(envFile,'utf8') : '';
  const newline = previous.includes('\r\n') ? '\r\n' : '\n';
  const line = 'SUPABASE_SECRET_KEY=' + key;
  const next = previous.match(keyLine)
    ? previous.replace(keyLine,line)
    : previous + (previous && !previous.endsWith('\n') ? newline : '') + line + newline;
  const temporary = envFile + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temporary,next,{flag:'wx',mode:0o600});
    fs.renameSync(temporary,envFile);
  } finally {
    fs.rmSync(temporary,{force:true});
  }
}

async function main() {
  const inheritedKey = process.env.SUPABASE_SECRET_KEY;
  const {loadedEnvFiles} = loadEnvConfig(directory,true);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const current = process.env.SUPABASE_SECRET_KEY;
  if (!url && !current && !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && process.env.DATABASE_URL) return;
  if (!url) throw Error('Configura NEXT_PUBLIC_SUPABASE_URL en .env.local con la URL del proyecto de empresa.');
  if (current && !current.startsWith('sb_publishable_') && current !== process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    try {
      await probe();
      return;
    } catch (error) {
      if (error.code !== 'TQ_SUPABASE_KEY_REJECTED') throw error;
    }
  }
  if (inheritedKey || loadedEnvFiles.some(f => f.path === '.env.development.local' && f.env?.SUPABASE_SECRET_KEY)) {
    throw Error('SUPABASE_SECRET_KEY tiene prioridad sobre .env.local. Corrige la variable en el entorno de arranque o en .env.development.local.');
  }
  const project = new URL(url);
  const ref = /^([a-z0-9]+)\.supabase\.co$/.exec(project.hostname)?.[1];
  if (project.protocol !== 'https:' || !ref || project.username || project.password || project.port) {
    throw Error('Para un dominio personalizado, configura la clave del servidor directamente en .env.local.');
  }
  console.log('Abre https://supabase.com/dashboard/project/' + ref + '/settings/api-keys');
  console.log('En Secret keys, copia una clave de servidor de este proyecto.');
  const key = await askForKey();
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) throw Error('Se necesita la clave de Secret keys que empieza por sb_secret_.');
  process.env.SUPABASE_SECRET_KEY = key;
  await probe();
  saveKey(key);
  console.log('Conexión con el campus de empresa verificada. Clave guardada.');
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
