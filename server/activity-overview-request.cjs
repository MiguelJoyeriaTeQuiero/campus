'use strict';

const {campusWebRequest} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {store} = require('./store.cjs');
const {actorPerson,unfinishedWorkbook} = require('./training.cjs');
const {readValidationState} = require('./store-validation-request.cjs');
const {teamNextAction,teamEvidence} = require('./team-rehearsal-request.cjs');
const {roleShiftSummary} = require('./role-shift-request.cjs');
const {reinforcementSummary,insightsAdminSummary} = require('./team-insights-request.cjs');
const {courseUpdatesSummary} = require('./course-updates-request.cjs');
const {readPlayback} = require('./learning-request.cjs');
const {readHomeAppearance} = require('./appearance-request.cjs');

function rehearsalSkills(events) {
  const skills=new Map();
  for (const event of [...events].sort((a,b)=>b.date.localeCompare(a.date))) {
    if (!skills.has(event.skill)) skills.set(event.skill,{
      id:'ensayo-'+event.skill,title:event.skill,evidence:[],
      next:{label:'Revisar el relevo del equipo',route:event.route}
    });
    skills.get(event.skill).evidence.push({label:event.title,detail:event.detail,route:event.route});
  }
  return [...skills.values()];
}

async function overview(db,actor,view,training) {
  if (!actor) throw statusError(401,'Inicia sesión para ver tu actividad.');
  if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
  if (!['home','record'].includes(view)) throw statusError(400,'La vista solicitada no existe.');
  if (actor.role==='admin' && view==='record') throw statusError(403,'El expediente pertenece al espacio de alumno.');
  const stateRead=training || readValidationState(db);
  if (actor.role==='admin') return {accountId:actor.id,support:await insightsAdminSummary(db,actor,await stateRead)};
  const [state,summaries]=await Promise.all([
    stateRead, Promise.allSettled([view==='home'?teamNextAction(db,actor):teamEvidence(db,actor),roleShiftSummary(db,actor)])
  ]);
  actorPerson(state,actor);
  const [team,role]=summaries.map(result=>{
    if (result.status==='rejected') throw result.reason;
    return result.value;
  });
  const [refuerzo,update]=await Promise.all([
    reinforcementSummary(db,actor,state),courseUpdatesSummary(db,actor,state)
  ]);
  if (view==='record') return {accountId:actor.id,competencies:[
    ...role.competencies,...rehearsalSkills(team),...refuerzo.competencies,...update.competencies
  ]};
  const choices=[['ensayo',team],['apoyo',refuerzo.nextAction],['novedades',update.nextAction],
    ['turno',role.nextAction],['practica',unfinishedWorkbook(state,actor)]];
  const action=choices.find(([,candidate])=>candidate);
  return {accountId:actor.id,nextAction:action?{kind:action[0],...action[1]}:null};
}

// The home panel can still offer an activity when video progress is temporarily unavailable.
async function dashboard(db,actor) {
  if (!actor || !['admin','employee'].includes(actor.role)) throw statusError(actor?403:401,'Inicia sesión con una cuenta del campus.');
  const training=readValidationState(db);
  const student=actor.role==='employee';
  const [activity,progress,appearance]=await Promise.allSettled([
    overview(db,actor,'home',training), student ? readPlayback(actor,db,training,true) : null,
    student ? readHomeAppearance(db,actor,null,{training,deferCustom:true}) : null
  ]);
  for (const part of [activity,progress]) {
    if (part.status!=='rejected') continue;
    const status=part.reason?.status ?? part.reason?.statusCode;
    if (status>=400 && status<500) throw part.reason;
    if (!status) console.error('[Actividad de Inicio]',part.reason?.name,part.reason?.message);
  }
  return {accountId:actor.id,role:actor.role,
    activity:activity.status==='fulfilled'?activity.value:null,
    progress:progress.status==='fulfilled'?progress.value:null,
    appearance:appearance.status==='fulfilled'?appearance.value:null};
}

function activityOverviewRequest(request,db=store) {
  const view=new URL(request.url).searchParams.get('view') || 'home';
  return campusWebRequest(request,db,actor=>view==='dashboard'?dashboard(db,actor):overview(db,actor,view));
}
module.exports={activityOverviewRequest,overview,dashboard};
