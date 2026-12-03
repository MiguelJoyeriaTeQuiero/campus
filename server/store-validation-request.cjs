'use strict';

const {isDeepStrictEqual}=require('node:util');
const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {readTraining,updateTraining,actorPerson}=require('./training.cjs');
const {canaryToday}=require('./demo-training.cjs');
const {store}=require('./store.cjs');

const reviewIdPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const sampleSteps=[
  'Pregunta a la clienta para quién es la joya y en qué ocasión la usará.',
  'Presenta dos opciones y explica cómo encaja cada pieza con sus preferencias.',
  'Comprueba que la elección responde a lo que necesita y acuerda el siguiente paso.'
];

function installSample(state) {
  if (process.env.TQ_DEMO!=='1' || state.validationDemoInstalled) return state;
  state.validationDemoInstalled=true;
  const courseId='venta-consultiva';
  const enrollment=state.enrollments.find(e=>e.personId==='celia' && e.courseId===courseId);
  const person=state.people.find(p=>p.id==='celia');
  if (!enrollment || !person || state.validationTemplates?.some(t=>t.courseId===courseId)) return state;
  (state.validationTemplates??=[]).push({courseId,steps:sampleSteps.slice(),version:1});
  (state.validationReviews??=[]).push({
    id:'demo-validacion-venta',enrollmentId:enrollment.id,templateVersion:1,center:person.center,
    reviewerId:'admin',reviewerName:'Departamento de Personas',createdAt:new Date().toISOString(),
    steps:sampleSteps.slice(),checks:[true,false,true],status:'support',
    note:'En el próximo turno, practica cómo relacionar cada una de las dos piezas con lo que ha contado la clienta.'
  });
  return state;
}

function access(state,actor) {
  const admin=actor.role==='admin';
  const self=admin ? null : actorPerson(state,actor);
  const reviewerCenter=self?.center && state.validationReviewers?.some(r=>r.personId===self.id && r.center===self.center) ? self.center : null;
  return {admin,self,reviewerCenter};
}

function canObserve(actor,rights,person) {
  return Boolean(person.active && person.id!==actor.id && !(actor.email && person.email===actor.email)
    && (rights.admin || (rights.reviewerCenter && rights.reviewerCenter===person.center)));
}

function publicReview(row) {
  const {id,createdAt,reviewerName,templateVersion,steps,checks,note,status}=row;
  return {id,createdAt,reviewerName,templateVersion,steps,checks,note,status};
}

function currentStatus(reviews,template) {
  const latest=reviews.at(-1);
  return latest && (!template || latest.templateVersion===template.version) ? latest.status : 'pending';
}

function creditStatus(enrollment,edition,day) {
  if (enrollment.accredited) return enrollment.expiresOn && enrollment.expiresOn<day?'expired':'accredited';
  return edition?.status==='closed'?'uncredited':'pending';
}

function overview(state,actor) {
  const rights=access(state,actor);
  const {admin,self,reviewerCenter}=rights;
  const people=new Map(state.people.map(p=>[p.id,p]));
  const courses=new Map(state.courses.map(c=>[c.id,c]));
  const editions=new Map(state.editions.map(e=>[e.id,e]));
  const templates=new Map((state.validationTemplates || []).map(t=>[t.courseId,t]));
  const byEnrollment=new Map();
  for (const review of state.validationReviews || []) {
    if (!byEnrollment.has(review.enrollmentId)) byEnrollment.set(review.enrollmentId,[]);
    byEnrollment.get(review.enrollmentId).push(review);
  }
  const assignments=[];
  const accessibleTemplates=new Set();
  const day=canaryToday();
  for (const enrollment of state.enrollments) {
    const person=people.get(enrollment.personId), course=courses.get(enrollment.courseId);
    if (!person || !course) continue;
    const own=self?.id===person.id;
    if (!admin && !own && !(reviewerCenter && person.active && person.center===reviewerCenter)) continue;
    const template=templates.get(course.id);
    const reviews=(byEnrollment.get(enrollment.id) || []).filter(r=>admin || own || r.center===reviewerCenter);
    if (!template && !reviews.length) continue;
    accessibleTemplates.add(course.id);
    const edition=editions.get(enrollment.editionId);
    assignments.push({
      enrollmentId:enrollment.id,personId:person.id,personName:person.name,center:person.center,courseId:course.id,courseTitle:course.title,
      editionTitle:edition?.title || course.title,accredited:enrollment.accredited===true,creditStatus:creditStatus(enrollment,edition,day),
      reviewable:canObserve(actor,rights,person) && !!template,status:currentStatus(reviews,template),
      templateVersion:template?.version ?? null,steps:template?.steps ?? [],reviews:reviews.map(publicReview)
    });
  }
  const active=state.people.filter(p=>p.active);
  return {
    canManage:admin,canReview:admin || !!reviewerCenter,
    centers:admin?[...new Set(active.map(p=>p.center).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')):[],
    people:admin?active.map(({id,name,center})=>({id,name,center})):[],
    courses:admin?state.courses.filter(c=>c.active!==false || templates.has(c.id)).map(({id,title})=>({id,title})):[],
    templates:admin?[...templates.values()]:reviewerCenter?[...templates.values()].filter(t=>accessibleTemplates.has(t.courseId)):[],
    reviewers:admin?(state.validationReviewers || []).filter(r=>people.get(r.personId)?.active && people.get(r.personId).center===r.center):[],
    assignments
  };
}

function configureTemplate(state,body) {
  const course=state.courses.find(c=>c.id===body.courseId);
  if (!course) throw statusError(404,'Curso no disponible.');
  if (!Array.isArray(body.steps) || body.steps.length!==3 || body.steps.some(s=>typeof s!=='string' || !s.trim() || s.trim().length>190)) {
    throw statusError(400,'Escribe tres pasos observables de hasta 190 caracteres cada uno.');
  }
  const steps=body.steps.map(s=>s.trim().normalize('NFC'));
  if (new Set(steps.map(s=>s.toLocaleLowerCase('es'))).size!==3) throw statusError(400,'Cada paso debe describir una acción distinta.');
  if (!Number.isSafeInteger(body.expectedVersion) || body.expectedVersion<0) throw statusError(400,'Revisa la versión de la plantilla.');
  const templates=state.validationTemplates??=[];
  const current=templates.find(t=>t.courseId===course.id);
  const version=current?.version ?? 0;
  const same=isDeepStrictEqual(current?.steps,steps);
  if (version!==body.expectedVersion && !(same && version===body.expectedVersion+1)) throw statusError(409,'La plantilla ha cambiado. Vuelve a abrirla.');
  if (!same) {
    const next={courseId:course.id,version:version+1,steps};
    if (current) Object.assign(current,next);
    else templates.push(next);
  }
}

function designate(state,body) {
  if (typeof body.enabled!=='boolean' || typeof body.center!=='string' || !body.center.trim()) throw statusError(400,'Selecciona la tienda y una persona responsable.');
  const person=state.people.find(p=>p.id===body.personId);
  if (!person) throw statusError(404,'Persona no disponible.');
  if (body.enabled && (!person.active || person.center!==body.center)) throw statusError(409,'La persona debe estar activa y pertenecer a la tienda seleccionada.');
  const reviewers=state.validationReviewers??=[];
  const index=reviewers.findIndex(r=>r.personId===person.id);
  if (body.enabled) {
    const row={personId:person.id,center:body.center};
    if (index<0) reviewers.push(row);
    else reviewers[index]=row;
  } else if (index>=0 && reviewers[index].center===body.center) reviewers.splice(index,1);
}

function observe(state,actor,body) {
  const rights=access(state,actor);
  if (!rights.admin && !rights.reviewerCenter) throw statusError(403,'Solo la persona responsable de la tienda o Personas puede registrar esta práctica.');
  if (!reviewIdPattern.test(typeof body.id==='string' ? body.id : '') || !Array.isArray(body.checks) || body.checks.length!==3 || body.checks.some(c=>typeof c!=='boolean')) {
    throw statusError(400,'Indica si se ha realizado cada uno de los tres pasos.');
  }
  if (body.note!=null && (typeof body.note!=='string' || body.note.trim().length>1000)) throw statusError(400,'La orientación admite hasta 1.000 caracteres.');
  const note=(body.note || '').trim();
  const enrollment=state.enrollments.find(e=>e.id===body.enrollmentId);
  const person=enrollment && state.people.find(p=>p.id===enrollment.personId);
  if (!person || (!rights.admin && person.center!==rights.reviewerCenter)) throw statusError(404,'Inscripción no disponible.');
  if (!canObserve(actor,rights,person)) throw statusError(403,'La práctica debe observarla otra persona y la inscripción debe corresponder a una persona activa.');
  const reviews=state.validationReviews??=[];
  const existing=reviews.find(r=>r.id===body.id);
  if (existing) {
    if (existing.reviewerId===actor.id && existing.enrollmentId===enrollment.id && existing.templateVersion===body.templateVersion
      && existing.note===note && isDeepStrictEqual(existing.checks,body.checks)) return;
    throw statusError(409,'Ya hay una observación con ese identificador.');
  }
  const template=state.validationTemplates?.find(t=>t.courseId===enrollment.courseId);
  if (!template || template.version!==body.templateVersion) throw statusError(409,'La plantilla ha cambiado. Revisa los pasos antes de registrar la práctica.');
  const history=reviews.filter(r=>r.enrollmentId===enrollment.id && (rights.admin || r.center===rights.reviewerCenter));
  if ((history.at(-1)?.id ?? null)!==body.previousReviewId) throw statusError(409,'Hay una observación más reciente. Revisa el historial antes de continuar.');
  if (currentStatus(history,template)==='validated') throw statusError(409,'La práctica ya está validada con estos pasos.');
  reviews.push({
    id:body.id,enrollmentId:enrollment.id,templateVersion:template.version,center:person.center,
    reviewerId:actor.id,reviewerName:rights.self?.name || actor.name || 'Departamento de Personas',createdAt:new Date().toISOString(),
    steps:template.steps.slice(),checks:body.checks.slice(),note,status:body.checks.every(Boolean)?'validated':'support'
  });
}

async function readValidationState(campusStore) {
  const state=await readTraining(campusStore);
  if (process.env.TQ_DEMO==='1' && !state.validationDemoInstalled) return updateTraining(campusStore,installSample);
  return state;
}

function storeValidationRequest(request,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para consultar las prácticas en tienda.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    if (request.method==='GET') {
      return overview(await readValidationState(campusStore),actor);
    }
    if (!['POST','PUT'].includes(request.method)) throw statusError(405,'Método no disponible.');
    if (request.method==='PUT' && actor.role!=='admin') throw statusError(403,'Solo Personas puede configurar las prácticas y los responsables.');
    const body=await readCommand(request,16*1024);
    if (!body || typeof body!=='object' || Array.isArray(body)) throw statusError(400,'Revisa los datos de la práctica.');
    return updateTraining(campusStore,state=>{
      installSample(state);
      if (request.method==='POST' && body.kind==='review') observe(state,actor,body);
      else if (request.method==='PUT' && body.kind==='template') configureTemplate(state,body);
      else if (request.method==='PUT' && body.kind==='reviewer') designate(state,body);
      else throw statusError(400,'Selecciona una operación válida para la práctica.');
      return {ok:true};
    });
  });
}

module.exports={storeValidationRequest,readValidationState};
