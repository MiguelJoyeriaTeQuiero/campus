'use strict';

const {isDeepStrictEqual} = require('node:util');
const {campusWebRequest, readCommand} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {actorPerson, readTraining, updateTraining} = require('./training.cjs');
const {store} = require('./store.cjs');

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const dayInCampus = new Intl.DateTimeFormat('sv-SE', {timeZone:'Atlantic/Canary'});
const normalize = value => value.trim().normalize('NFC').toLocaleLowerCase('es');
const sameStep = (a,b) => a.courseId === b.courseId && a.materialId === b.materialId && normalize(a.step) === normalize(b.step);

function required(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw statusError(400, 'Revisa el campo «' + label + '» (máximo ' + max + ' caracteres).');
  }
  return value.trim();
}

function changeFields(body) {
  if (!Array.isArray(body.options) || body.options.length < 2 || body.options.length > 4) {
    throw statusError(400,'Incluye entre dos y cuatro respuestas.');
  }
  const options = body.options.map(v => required(v,240,'Respuesta'));
  if (new Set(options.map(normalize)).size !== options.length || !Number.isInteger(body.correctIndex) || !options[body.correctIndex]) {
    throw statusError(400,'Distingue las opciones y señala una respuesta correcta.');
  }
  const before = required(body.before,2000,'Antes');
  const after = required(body.after,2000,'Ahora');
  if (before === after) throw statusError(400,'Escribe qué cambia en este paso.');
  return {
    courseId:required(body.courseId,160,'Curso'), materialId:body.materialId ? required(body.materialId,160,'Lección') : null,
    step:required(body.step,160,'Paso que cambia'), before, after, options, correctIndex:body.correctIndex,
    question:required(body.question,420,'Pregunta de comprobación'), explanation:required(body.explanation,650,'Explicación')
  };
}

function publish(state,actor,body) {
  if (typeof body.id !== 'string' || !uuid.test(body.id) || !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 0) {
    throw statusError(400,'Abre la última versión del curso para publicar un cambio.');
  }
  const fields = changeFields(body);
  const revisions = state.courseUpdates ??= [];
  const repeat = revisions.find(r => r.id === body.id);
  if (repeat) {
    if (repeat.authorId !== actor.id || !Object.keys(fields).every(k => isDeepStrictEqual(fields[k],repeat[k]))) {
      throw statusError(409,'Hay otra publicación con este identificador.');
    }
    return {id:repeat.id,version:repeat.version};
  }
  const course = state.courses.find(c => c.id === fields.courseId && c.active !== false);
  if (!course) throw statusError(404,'El curso no está disponible para publicar.');
  const history = revisions.filter(r => r.courseId === course.id);
  const version = (history.at(-1)?.version ?? 0) + 1;
  if (body.expectedVersion !== version - 1) throw statusError(409,'Hay un cambio posterior. Vuelve a abrir la ficha para revisarlo.');
  const previous = history.findLast(r => sameStep(r, fields));
  if (previous && previous.after !== fields.before) throw statusError(409,'El texto anterior debe coincidir con la última versión de este paso.');
  let sourceTitle = 'Paso del curso';
  if (fields.materialId) {
    const material = course.materials?.find(m => m.id === fields.materialId && m.kind === 'text' && !m.hidden);
    if (!material) throw statusError(409,'La lección escrita ya no está disponible.');
    const at = material.text.indexOf(fields.before);
    if (at < 0 || material.text.lastIndexOf(fields.before) !== at) {
      throw statusError(409,'Copia un fragmento que aparezca una sola vez en la lección actual.');
    }
    const updated = material.text.slice(0,at) + fields.after + material.text.slice(at + fields.before.length);
    if (updated.length > 16000) throw statusError(400,'La lección actualizada supera los 16.000 caracteres.');
    material.text = updated;
    sourceTitle = material.title;
  }
  const now = new Date();
  const today = dayInCampus.format(now);
  const audience = [...new Set(state.enrollments.filter(e =>
    e.courseId === course.id && e.accredited && (!e.accreditedOn || e.accreditedOn <= today)
  ).map(e => e.personId))];
  revisions.push({...fields,id:body.id,version,sourceTitle,authorId:actor.id,publishedAt:now.toISOString(),audience});
  return {id:body.id,version};
}

function eligible(state,actor,revision) {
  return revision.audience.includes(actor.id) && state.enrollments.some(e => e.courseId === revision.courseId && e.personId === actor.id && e.accredited);
}

function isSuperseded(revisions,revision) {
  return revisions.some(r => r.version > revision.version && sameStep(r,revision));
}

function review(state,actor,body) {
  actorPerson(state,actor);
  const all = state.courseUpdates || [];
  const revision = all.find(r => r.id === body.id);
  if (!revision || !eligible(state,actor,revision)) throw statusError(404,'Este cambio no está disponible en tu expediente.');
  if (isSuperseded(all,revision)) throw statusError(409,'Hay una versión más reciente de este paso. Abre de nuevo las novedades del curso.');
  if (!Number.isInteger(body.answer) || !revision.options[body.answer]) throw statusError(400,'Selecciona una de las respuestas.');
  const checks = state.courseUpdateChecks ??= [];
  let check = checks.find(c => c.revisionId === revision.id && c.personId === actor.id);
  if (!check) {
    check = {id:JSON.stringify([revision.id,actor.id]),revisionId:revision.id,personId:actor.id,answers:[]};
    checks.push(check);
  }
  if (!check.completedAt && !check.answers.includes(body.answer)) check.answers.push(body.answer);
  if (!check.completedAt && body.answer === revision.correctIndex) check.completedAt = new Date().toISOString();
  return {completed:!!check.completedAt, explanation:revision.explanation};
}

function present(state,actor,courseId) {
  const admin = actor.role === 'admin';
  if (!admin) actorPerson(state,actor);
  const revisions = state.courseUpdates || [];
  const credits = new Set(state.enrollments.filter(e => e.personId === actor.id && e.accredited).map(e => e.courseId));
  const courses = state.courses.filter(c => admin ? c.id === courseId || c.active !== false || revisions.some(r => r.courseId === c.id) : credits.has(c.id));
  const selected = courseId && courses.find(c => c.id === courseId);
  if (courseId && !selected) throw statusError(404,'Curso no disponible.');
  const myChecks = new Map((state.courseUpdateChecks || []).filter(c => c.personId === actor.id).map(c => [c.revisionId,c]));
  const available = revisions.filter(r => admin || (credits.has(r.courseId) && r.audience.includes(actor.id)));
  const statusOf = r => isSuperseded(revisions,r) ? 'superseded' : myChecks.get(r.id)?.completedAt ? 'completed' : 'pending';
  const cards = courses.map(c => {
    const changes = available.filter(r => r.courseId === c.id);
    return {id:c.id,title:c.title,code:c.code,total:changes.length,pending:admin ? 0 : changes.filter(r => statusOf(r) === 'pending').length};
  }).filter(c => admin || c.total);
  if (!selected) return {courses:cards};
  const changes = available.filter(r => r.courseId === selected.id).reverse().map(r => {
    const {id,version,step,before,after,sourceTitle,question,options,publishedAt,materialId} = r;
    const status = statusOf(r);
    const check = myChecks.get(id);
    return {id,version,step,before,after,sourceTitle,publishedAt,materialId,status,
      question,options, ...(admin || check?.answers.length ? {explanation:r.explanation} : {}),
      ...(admin ? {correctIndex:r.correctIndex,recipients:r.audience.length} : {completedAt:check?.completedAt || null,answers:check?.answers || []})};
  });
  return {course:{id:selected.id,title:selected.title,code:selected.code,active:selected.active !== false,
    ...(admin ? {materials:(selected.materials || []).filter(m => !m.hidden && m.kind === 'text').map(({id,title,text})=>({id,title,text})),
      version:changes[0]?.version || 0} : {})},changes};
}

async function courseUpdatesSummary(db,actor,trainingState) {
  if (actor?.role !== 'employee') return {nextAction:null,competencies:[]};
  const state = trainingState ?? await readTraining(db);
  actorPerson(state,actor);
  const byCourse = new Map(state.courses.map(c=>[c.id,c]));
  const credits = new Set(state.enrollments.filter(e=>e.personId === actor.id && e.accredited).map(e=>e.courseId));
  const checks = new Map((state.courseUpdateChecks || []).filter(c=>c.personId === actor.id && c.completedAt).map(c=>[c.revisionId,c]));
  const latestSteps = new Set();
  const evidence = [];
  let nextAction = null;
  for (const r of [...(state.courseUpdates || [])].reverse()) {
    const course = byCourse.get(r.courseId);
    if (!course || !credits.has(course.id)) continue;
    const key = JSON.stringify([r.courseId,r.materialId,normalize(r.step)]);
    const superseded = latestSteps.has(key);
    latestSteps.add(key);
    if (!r.audience.includes(actor.id)) continue;
    const route = 'novedades/' + encodeURIComponent(course.id);
    if (checks.has(r.id)) {
      evidence.push({label:r.step,detail:course.title + ' · Versión ' + r.version,route,
        type:superseded ? 'Comprobación de una versión anterior' : 'Cambio de procedimiento comprobado'});
    } else if (!superseded && !nextAction) {
      nextAction = {title:r.step,detail:course.title,route};
    }
  }
  const competencies = evidence.length ? [{id:'novedades-procedimientos',title:'Aplicación de procedimientos actualizados',evidence,
    next:nextAction ? {label:'Comprobar el siguiente cambio',route:nextAction.route} : {label:'Consultar mis cambios de curso',route:'novedades'}}] : [];
  return {nextAction,competencies};
}

function courseUpdatesRequest(request,db=store) {
  return campusWebRequest(request,db,async actor => {
    if (!actor) throw statusError(401,'Inicia sesión para consultar las novedades.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    if (request.method === 'GET') return {accountId:actor.id,...present(await readTraining(db),actor,new URL(request.url).searchParams.get('courseId'))};
    if (request.method !== 'POST') throw statusError(405,'Método no disponible.');
    const body = await readCommand(request,32*1024);
    if (body?.accountId !== actor.id) throw statusError(403,'Tu cuenta ha cambiado. Vuelve a abrir las novedades.');
    if (body?.action === 'publish' && actor.role === 'admin') return updateTraining(db,state=>publish(state,actor,body));
    if (body?.action === 'review' && actor.role === 'employee') return updateTraining(db,state=>review(state,actor,body));
    throw statusError(403,'Tu perfil no puede realizar esta acción.');
  });
}

module.exports = {courseUpdatesRequest,courseUpdatesSummary};
