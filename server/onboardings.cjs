'use strict';

const {isDeepStrictEqual} = require('node:util');
const {statusError} = require('./request-origin.cjs');
const {emptyWelcomeProgress, welcomeChecklists} = require('../shared/welcome-content.mjs');
const {oracleMotifs} = require('../shared/oracle-motifs.cjs');

const section = 'onboardings-v1';
const empty = {sessions:[]};
const taskNames = new Set(Object.values(welcomeChecklists).flatMap(group => group.items));
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const within = (value,min,max) => Number.isSafeInteger(value) && value>=min && value<=max;
const allowed = (record,keys) => object(record) && Object.keys(record).every(key=>keys.includes(key));
const optionalText = (value,max) => typeof value==='string' && value.length<=max;
const invalid = message => statusError(400,message);

function requiredText(value,label,max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length>max) {
    throw invalid('Indica '+label+' (hasta '+max+' caracteres).');
  }
  return value.trim().normalize('NFC');
}

function readCard(card) {
  if (!allowed(card,['seed','motif','palette','title','message'])
    || !within(card.seed,1,2147483647)
    || typeof card.motif !== 'string' || !Object.hasOwn(oracleMotifs,card.motif)
    || !['atlantico','amatista','esmeralda'].includes(card.palette)) {
    throw invalid('La carta de bienvenida no es válida.');
  }
  return {seed:card.seed,motif:card.motif,palette:card.palette,
    title:requiredText(card.title,'el título de la carta',60),
    message:requiredText(card.message,'el mensaje de la carta',240)};
}

function readProgress(progress) {
  if (!allowed(progress,Object.keys(emptyWelcomeProgress()))
    || !within(progress.stage,0,6) || !Array.isArray(progress.completed)
    || progress.completed.length>7 || !progress.completed.every(step=>within(step,0,6))
    || new Set(progress.completed).size!==progress.completed.length
    || !['','alianza','aros','pulsera','colgante','otra'].includes(progress.choice)
    || !optionalText(progress.other,100) || !optionalText(progress.reason,500)
    || !['','Verdadero','Falso'].includes(progress.answer) || !within(progress.prompt,0,2)
    || typeof progress.sharedInPerson!=='boolean' || typeof progress.revealed!=='boolean'
    || !object(progress.checked)
    || !Object.entries(progress.checked).every(([key,value])=>taskNames.has(key) && typeof value==='boolean')) {
    throw invalid('Revisa los datos de las actividades de la jornada.');
  }
  return {...progress,completed:[...progress.completed].sort((a,b)=>a-b)};
}

async function handleOnboardings(method,body,store) {
  if (method==='GET') {
    const state=await store.read(section,empty);
    return {sessions:state.sessions.slice().sort((a,b)=>b.startedAt.localeCompare(a.startedAt) || a.id.localeCompare(b.id))};
  }
  if (!['POST','PATCH'].includes(method)) throw statusError(405,'Método no disponible.');
  if (!object(body) || typeof body.id!=='string' || !uuid.test(body.id)) throw invalid('La jornada indicada no es válida.');
  const id = body.id.toLowerCase();
  const now = new Date().toISOString();
  function write(change) {
    // Supabase only reads and commits this person's row, including the header on first use.
    return store.updateWithHeader ? store.updateWithHeader(section,empty,id,change) : store.update(section,empty,change);
  }

  if (method==='POST') {
    if (!allowed(body,['id','name','position','card'])) throw invalid('Revisa el formulario de acogida.');
    const name=requiredText(body.name,'el nombre de la persona',120);
    const position=requiredText(body.position,'el puesto',120);
    const card=readCard(body.card);
    return write(state=>{
      const current=state.sessions.find(item=>item.id===id);
      if (current) {
        if (current.name===name && current.position===position && isDeepStrictEqual(current.card,card)) return {session:current};
        throw statusError(409,'Ese identificador corresponde a otra acogida.');
      }
      const session={id,name,position,card,progress:emptyWelcomeProgress(),status:'in_progress',version:1,
        startedAt:now,updatedAt:now,finishedAt:null};
      state.sessions.push(session);
      return {session};
    });
  }

  if (!allowed(body,['id','version','progress','status']) || !within(body.version,1,Number.MAX_SAFE_INTEGER)
    || !['in_progress','completed'].includes(body.status)) throw invalid('La actualización de la jornada no es válida.');
  const progress=readProgress(body.progress);
  if ((body.status==='completed' && !progress.completed.includes(6)) || (progress.revealed && body.status!=='completed')) {
    throw invalid('Termina la jornada antes de revelar la carta.');
  }
  return write(state=>{
    const current=state.sessions.find(item=>item.id===id);
    if (!current) throw statusError(404,'No se ha encontrado esta jornada.');
    const same=current.status===body.status && isDeepStrictEqual(current.progress,progress);
    if (same && (current.version===body.version || current.version===body.version+1)) return {session:current};
    if (current.version!==body.version) throw statusError(409,'Otra persona ha actualizado esta jornada. Vuelve a abrirla.');
    if (current.finishedAt && (body.status!=='completed' || !progress.revealed
      || !isDeepStrictEqual(progress,{...current.progress,revealed:true}))) {
      throw statusError(409,'La jornada ya está terminada.');
    }
    current.progress=progress;
    current.status=body.status;
    current.updatedAt=now;
    current.version++;
    if (body.status==='completed' && !current.finishedAt) current.finishedAt=now;
    return {session:current};
  });
}

module.exports = {handleOnboardings};
