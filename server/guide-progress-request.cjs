'use strict';

const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {store}=require('./store.cjs');

const initial={read:[],saved:[],revision:0,changes:[]};
const chapterSlug=/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const limit=512;
const historyLimit=32;

function snapshot(actor,state) {
  return {accountId:actor.id,role:actor.role,revision:state.revision,read:state.read,saved:state.saved};
}

async function readGuideProgress(actor,db) {
  return snapshot(actor,await db.read('guide-progress:'+actor.id,initial));
}

function validate(body,actor) {
  if (!body || typeof body!=='object' || Array.isArray(body)) throw statusError(400,'La marca de lectura no es válida.');
  if (body.accountId!==actor.id || (body.role!==undefined && body.role!==actor.role)) {
    throw statusError(403,'Ha cambiado la cuenta activa. Vuelve a abrir la guía.');
  }
  if (!['read','saved'].includes(body.field) || typeof body.value!=='boolean' ||
      typeof body.id!=='string' || body.id.length>80 || !chapterSlug.test(body.id) ||
      !Number.isSafeInteger(body.revision) || body.revision<0 ||
      Object.keys(body).some(key=>!['accountId','role','field','value','id','revision'].includes(key))) {
    throw statusError(400,'Revisa el capítulo y la marca seleccionada.');
  }
}

function applyMark(state,body) {
  const {field,id,value,revision}=body;
  const list=state[field];
  if (revision>state.revision) throw statusError(409,'Vuelve a cargar las marcas de tu guía.');
  if (list.includes(id)===value) return;
  // Independent changes from two devices can merge. A delayed retry must never
  // revert a more recent change to this exact flag. Bound the conflict history.
  const lastChange=state.changes.some(change=>change.revision>revision && change.field===field && change.id===id);
  if (revision<state.revision-state.changes.length || lastChange) {
    throw statusError(409,'Tus marcas han cambiado en otra sesión. Revisa la versión actual.');
  }
  if (value) {
    if (list.length>=limit) throw statusError(422,'Has alcanzado el límite de capítulos marcados.');
    list.push(id);
  } else {
    list.splice(list.indexOf(id),1);
  }
  state.revision+=1;
  state.changes.push({field,id,revision:state.revision});
  if (state.changes.length>historyLimit) state.changes.shift();
}

function guideProgressRequest(request,db=store) {
  return campusWebRequest(request,db,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para guardar tu lectura.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a la guía.');
    if (request.method==='GET') return readGuideProgress(actor,db);
    if (request.method!=='PUT') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,2048);
    validate(body,actor);
    return db.update('guide-progress:'+actor.id,initial,state=>{
      applyMark(state,body);
      return snapshot(actor,state);
    });
  });
}

module.exports={guideProgressRequest,readGuideProgress};
