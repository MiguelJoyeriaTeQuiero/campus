'use strict';

const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {actorPerson,updateTraining}=require('./training.cjs');
const {readValidationState}=require('./store-validation-request.cjs');
const {store}=require('./store.cjs');

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const unavailable=()=>statusError(404,'Este refuerzo no está disponible.');
const link=id=>'apoyo/'+encodeURIComponent(id);
function text(value,min,max,message) {
  const result=typeof value==='string'?value.trim():'';
  if(result.length<min || result.length>max)throw statusError(400,message);
  return result;
}

function practiceIndex(state) {
  const index=list=>new Map(list.map(row=>[row.id,row]));
  const enrollments=index(state.enrollments),people=index(state.people),courses=index(state.courses);
  const templates=new Map((state.validationTemplates || []).map(t=>[t.courseId,t]));
  const histories=new Map();
  for(const review of state.validationReviews || []) {
    if(!histories.has(review.enrollmentId))histories.set(review.enrollmentId,[]);
    histories.get(review.enrollmentId).push(review);
  }
  return {enrollments,people,courses,templates,histories};
}

function comparison(item,index) {
  const history=index.histories.get(item.enrollmentId) || [];
  if(item.practice) {
    // Ordering within the enrollment also works when two observations share a clock tick.
    const anchor=history.findIndex(r=>r.id===item.practice.lastReviewId);
    if(anchor!==-1) {
      const after=history.slice(anchor+1).find(r=>r.templateVersion===item.version && r.steps[item.stepIndex]===item.step &&
        typeof r.checks[item.stepIndex]==='boolean');
      if(after)return {stage:after.checks[item.stepIndex]?'independent':'support',at:after.createdAt,reviewer:after.reviewerName,note:after.note};
    }
  }
  if(!item.practice) {
    const baseline=history.findIndex(r=>r.id===item.reviewId);
    const passed=baseline<0?null:history.slice(baseline+1).find(r=>r.templateVersion===item.version &&
      r.steps[item.stepIndex]===item.step && r.checks[item.stepIndex]===true);
    if(passed)return {stage:'alreadyObserved',at:passed.createdAt,reviewer:passed.reviewerName,note:passed.note};
  }
  if(index.templates.get(item.courseId)?.version!==item.version)return {stage:'changed'};
  return {stage:item.practice?'awaiting':'assigned'};
}

function publicAssignment(item,index) {
  return {id:item.id,enrollmentId:item.enrollmentId,courseId:item.courseId,courseTitle:item.courseTitle,version:item.version,stepIndex:item.stepIndex,step:item.step,
    personId:item.personId,personName:index.people.get(item.personId)?.name || item.personName,center:item.center,
    baselineAt:item.baselineAt,note:item.note,guidance:item.guidance,exercise:item.exercise,assignedAt:item.assignedAt,
    practice:item.practice?{response:item.practice.response,at:item.practice.at}:null,comparison:comparison(item,index)};
}

function adminOverview(state,center='') {
  const index=practiceIndex(state),courses=new Map(),centers=new Set(),peopleNeedingSupport=new Set(),stepKeys=new Set();
  const pendingByStep=new Map();
  const assignments=(state.validationReinforcements || []).map(item=>{
    const result=publicAssignment(item,index);
    if(['assigned','awaiting'].includes(result.comparison.stage))pendingByStep.set(item.enrollmentId+':'+item.version+':'+item.stepIndex,item.id);
    return result;
  }).reverse();
  for(const [enrollmentId,history] of index.histories) {
    const enrollment=index.enrollments.get(enrollmentId);
    const course=index.courses.get(enrollment?.courseId),person=index.people.get(enrollment?.personId);
    if(!course || !person)continue;
    for(const review of history) {
      if(review.center)centers.add(review.center);
      if(center && review.center!==center)continue;
      if(!courses.has(course.id))courses.set(course.id,{id:course.id,title:course.title,observed:0,needs:0,steps:new Map()});
      const group=courses.get(course.id);
      for(const [i,step] of review.steps.entries()) {
        const check=review.checks[i];
        if(typeof check!=='boolean')continue;
        const key=review.templateVersion+':'+i;
        if(!group.steps.has(key))group.steps.set(key,{key,index:i,version:review.templateVersion,text:step,observed:0,needs:0,people:[]});
        const row=group.steps.get(key);
        row.observed++;group.observed++;
        if(check)continue;
        row.needs++;group.needs++;
        if(review!==history.at(-1) || !person.active || index.templates.get(course.id)?.version!==review.templateVersion)continue;
        peopleNeedingSupport.add(person.id);stepKeys.add(course.id+':'+key);
        row.people.push({personId:person.id,name:person.name,reviewId:review.id,center:review.center,note:review.note,
          at:review.createdAt,assignmentId:pendingByStep.get(enrollmentId+':'+key) || null});
      }
    }
  }
  const scoped=assignments.filter(a=>!center || a.center===center);
  return {role:'admin',center,centers:[...centers].sort((a,b)=>a.localeCompare(b,'es')),
    summary:{peopleNeedingSupport:peopleNeedingSupport.size,stepsNeedingSupport:stepKeys.size,awaitingObservation:scoped.filter(a=>a.comparison.stage==='awaiting').length},
    courses:[...courses.values()].map(g=>({...g,steps:[...g.steps.values()].sort((a,b)=>b.version-a.version || a.index-b.index)}))
      .sort((a,b)=>b.needs-a.needs || a.title.localeCompare(b.title,'es')),assignments:scoped};
}

function personalAssignments(state,actor) {
  const person=actorPerson(state,actor),index=practiceIndex(state);
  return (state.validationReinforcements || []).filter(r=>r.personId===person.id).map(r=>publicAssignment(r,index)).reverse();
}

async function insightsAdminSummary(db,actor,trainingState) {
  if(actor?.role!=='admin')throw statusError(403,'Solo Personas puede consultar el conjunto del equipo.');
  const state=trainingState ?? await readValidationState(db);
  const {summary,courses}=adminOverview(state);
  let priorityStep=null,mostPeople=0;
  for(const course of courses) {
    for(const step of course.steps) {
      const count=new Set(step.people.map(p=>p.personId)).size;
      if(count<=mostPeople)continue;
      mostPeople=count;
      const query=new URLSearchParams({curso:course.id,paso:step.key});
      priorityStep={text:step.text,courseTitle:course.title,route:'apoyo?'+query+'#pasos-observados'};
    }
  }
  return {...summary,route:'apoyo',priorityStep};
}
async function reinforcementSummary(db,actor,trainingState) {
  if(actor?.role!=='employee')return {nextAction:null,competencies:[]};
  const state=trainingState ?? await readValidationState(db);
  const assignments=personalAssignments(state,actor);
  const pending=assignments.find(a=>a.comparison.stage==='assigned');
  const skills=new Map();
  for(const item of assignments) {
    if(!item.practice)continue;
    const id='refuerzo-'+item.courseId+'-'+item.version+'-'+item.stepIndex,route=link(item.id);
    if(!skills.has(id))skills.set(id,{id,title:item.step,evidence:[],next:{label:'Ver el seguimiento',route}});
    const label=item.comparison.stage==='independent'?'Realizado sin ayuda en tienda':
      item.comparison.stage==='support'?'Ensayo completado, pendiente de más apoyo':'Ensayo completado';
    skills.get(id).evidence.push({label,detail:item.courseTitle,route});
  }
  return {nextAction:pending?{title:'Practicar un paso pendiente',detail:pending.step,route:link(pending.id)}:null,competencies:[...skills.values()]};
}

function assign(state,body) {
  if(typeof body.id!=='string' || !uuid.test(body.id) || !Number.isInteger(body.stepIndex) || body.stepIndex<0)throw statusError(400,'Selecciona un paso válido.');
  const guidance=text(body.guidance,1,1000,'Escribe una orientación de hasta 1.000 caracteres.');
  const exercise=text(body.exercise,1,700,'Escribe una consigna de hasta 700 caracteres.');
  const items=state.validationReinforcements??=[];
  const existing=items.find(a=>a.id===body.id);
  if(existing) {
    if(existing.reviewId!==body.reviewId || existing.stepIndex!==body.stepIndex || existing.guidance!==guidance || existing.exercise!==exercise) {
      throw statusError(409,'Ese identificador corresponde a otro refuerzo.');
    }
    return existing.id;
  }
  const review=(state.validationReviews || []).find(r=>r.id===body.reviewId),index=practiceIndex(state);
  const enrollment=index.enrollments.get(review?.enrollmentId),person=index.people.get(enrollment?.personId);
  const course=index.courses.get(enrollment?.courseId);
  if(!course || !person?.active)throw unavailable();
  if(index.histories.get(enrollment.id)?.at(-1)?.id!==review.id || index.templates.get(course.id)?.version!==review.templateVersion) {
    throw statusError(409,'La práctica ha cambiado. Actualiza el panel antes de asignar el refuerzo.');
  }
  if(review.checks[body.stepIndex]!==false)throw statusError(400,'Selecciona un paso observado que necesita apoyo.');
  const duplicate=items.find(a=>a.enrollmentId===enrollment.id && a.version===review.templateVersion && a.stepIndex===body.stepIndex &&
    (a.reviewId===review.id || ['assigned','awaiting'].includes(comparison(a,index).stage)));
  if(duplicate) {
    if(duplicate.guidance===guidance && duplicate.exercise===exercise)return duplicate.id;
    throw statusError(409,'Ya hay un refuerzo para este paso. Actualiza el panel para verlo.');
  }
  items.push({id:body.id,reviewId:review.id,enrollmentId:enrollment.id,courseId:course.id,courseTitle:course.title,
    personId:person.id,personName:person.name,version:review.templateVersion,stepIndex:body.stepIndex,step:review.steps[body.stepIndex],
    note:review.note || '',guidance,exercise,center:review.center,baselineAt:review.createdAt,assignedAt:new Date().toISOString(),practice:null});
  return body.id;
}

function rehearse(state,actor,body) {
  const person=actorPerson(state,actor);
  const item=state.validationReinforcements?.find(r=>r.id===body.id && r.personId===person.id);
  if(!item)throw unavailable();
  const response=text(body.response,12,1200,'Describe en una frase de entre 12 y 1.200 caracteres lo que harías.');
  if(item.practice) {
    if(item.practice.response!==response)throw statusError(409,'Tu ensayo ya se ha registrado. Vuelve a abrir el seguimiento.');
    return item.id;
  }
  const index=practiceIndex(state);
  if(comparison(item,index).stage!=='assigned')throw statusError(409,'Hay una observación o una plantilla más reciente. Consulta el seguimiento.');
  item.practice={response,at:new Date().toISOString(),lastReviewId:index.histories.get(item.enrollmentId).at(-1).id};
  return item.id;
}

function teamInsightsRequest(request,db=store) {
  return campusWebRequest(request,db,async actor=>{
    if(!actor)throw statusError(401,'Inicia sesión para consultar el apoyo en tienda.');
    if(!['admin','employee'].includes(actor.role))throw statusError(403,'Tu cuenta no tiene acceso a esta práctica.');
    if(request.method==='GET') {
      const state=await readValidationState(db);
      const overview=actor.role==='admin'?adminOverview(state,new URL(request.url).searchParams.get('centro') || ''):
        {role:'employee',assignments:personalAssignments(state,actor)};
      return {accountId:actor.id,...overview};
    }
    if(request.method!=='POST')throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,7168);
    if(!body || body.accountId!==actor.id)throw statusError(403,'La cuenta ha cambiado. Vuelve a abrir el campus.');
    if(body.action==='assign' && actor.role!=='admin')throw statusError(403,'Solo Personas puede asignar refuerzos.');
    if(body.action==='rehearse' && actor.role!=='employee')throw statusError(403,'El ensayo pertenece a la persona asignada.');
    if(!['assign','rehearse'].includes(body.action))throw statusError(400,'Acción de refuerzo no disponible.');
    const id=await updateTraining(db,state=>body.action==='assign'?assign(state,body):rehearse(state,actor,body));
    return {accountId:actor.id,id};
  });
}

module.exports={teamInsightsRequest,reinforcementSummary,insightsAdminSummary};
