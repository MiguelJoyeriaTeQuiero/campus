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

async function overview(db,actor,view) {
  if (!actor) throw statusError(401,'Inicia sesión para ver tu actividad.');
  if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
  if (!['home','record'].includes(view)) throw statusError(400,'La vista solicitada no existe.');
  if (actor.role==='admin' && view==='record') throw statusError(403,'El expediente pertenece al espacio de alumno.');
  const state=await readValidationState(db);
  if (actor.role==='admin') return {accountId:actor.id,support:await insightsAdminSummary(db,actor,state)};
  actorPerson(state,actor);
  const [team,refuerzo,role,update]=await Promise.all([
    view==='home'?teamNextAction(db,actor):teamEvidence(db,actor),
    reinforcementSummary(db,actor,state),roleShiftSummary(db,actor),courseUpdatesSummary(db,actor,state)
  ]);
  if (view==='record') return {accountId:actor.id,competencies:[
    ...role.competencies,...rehearsalSkills(team),...refuerzo.competencies,...update.competencies
  ]};
  const choices=[['ensayo',team],['apoyo',refuerzo.nextAction],['novedades',update.nextAction],
    ['turno',role.nextAction],['practica',unfinishedWorkbook(state,actor)]];
  const action=choices.find(([,candidate])=>candidate);
  return {accountId:actor.id,nextAction:action?{kind:action[0],...action[1]}:null};
}

function activityOverviewRequest(request,db=store) {
  return campusWebRequest(request,db,actor=>overview(db,actor,new URL(request.url).searchParams.get('view') || 'home'));
}
module.exports={activityOverviewRequest,overview};
