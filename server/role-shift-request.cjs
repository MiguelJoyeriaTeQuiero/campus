'use strict';

const {campusWebRequest,readCommand} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {store} = require('./store.cjs');
const {cases} = require('./role-shift-cases.cjs');

const byId = new Map(cases.map(item=>[item.id,item]));
const section = actor=>'role-shift:'+actor.id;
const initial = {attempts:[]};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const validId = id=>typeof id==='string' && uuid.test(id);
const unavailable = ()=>statusError(404,'Este turno no está disponible en tu cuenta.');
const link = item=>'turno/'+item.id;

function description(scenario) {
  const {id,title,setting,description,photo,icon,steps} = scenario;
  return {id,title,setting,description,photo,icon,total:steps.length};
}

function brief(attempt) {
  const scenario=byId.get(attempt.roleId);
  return {id:attempt.id,roleId:scenario.id,title:scenario.title,startedAt:attempt.startedAt,
    completedAt:attempt.completedAt,progress:attempt.decisions.length,total:scenario.steps.length};
}

function explain(step,decision) {
  const choice=step.options.find(option=>option.id===decision.choiceId);
  return {id:step.id,time:step.time,title:step.title,skill:step.skill,choice:choice.label,
    outcome:choice.outcome,tip:choice.tip,strong:Boolean(choice.strong)};
}

function view(attempt) {
  const scenario=byId.get(attempt.roleId);
  const decisions=attempt.decisions.map((decision,i)=>explain(scenario.steps[i],decision));
  const index=decisions.length;
  const step=scenario.steps[index];
  const last=index>0 && scenario.steps[index-1].options.find(option=>option.id===attempt.decisions[index-1].choiceId);
  const current=step ? {id:step.id,time:step.time,title:step.title,prompt:step.prompt,
    context:last?.handoff||null,options:step.options.map(({id,label})=>({id,label}))} : null;
  const recommendation=attempt.completedAt ? decisions.find(decision=>!decision.strong)?.skill.next ||
    {label:'Explorar mi itinerario',route:'camino'} : null;
  return {...brief(attempt),role:description(scenario),timeline:scenario.steps.map(s=>s.time),
    current,decisions,recommendation};
}

function overview(state) {
  const newestFirst=[...state.attempts].reverse();
  const history=newestFirst.filter(item=>item.completedAt).sort((a,b)=>b.completedAt.localeCompare(a.completedAt));
  return {roles:cases.map(item=>{
    const last=newestFirst.find(a=>a.roleId===item.id);
    return {...description(item),latest:last?brief(last):null};
  }),history:history.map(brief)};
}

async function roleShiftSummary(db,actor) {
  const state=await db.read(section(actor),initial);
  const newestFirst=[...state.attempts].reverse();
  const open=newestFirst.find(attempt=>!attempt.completedAt);
  const scenario=open && byId.get(open.roleId);
  const nextAction=open ? {title:scenario.steps[open.decisions.length].title,
    detail:scenario.title+' · Decisión '+(open.decisions.length+1)+' de '+scenario.steps.length,
    photo:scenario.photo,route:link(open)} : null;
  const competencies=new Map();
  const seen=new Set();
  for (const attempt of newestFirst) {
    if (!attempt.completedAt || seen.has(attempt.roleId)) continue;
    seen.add(attempt.roleId);
    const completed=view(attempt);
    for (const decision of completed.decisions) {
      const {id,title,next}=decision.skill;
      if (!competencies.has(id)) competencies.set(id,{id,title,evidence:[],next});
      competencies.get(id).evidence.push({label:'Turno simulado · '+completed.title,
        detail:decision.outcome,route:link(attempt)});
    }
  }
  return {nextAction,competencies:[...competencies.values()]};
}

function start(state,body,now) {
  if (!byId.has(body.roleId) || (body.previousId!==null && !validId(body.previousId))) {
    throw statusError(400,'Selecciona un puesto disponible.');
  }
  const existing=state.attempts.find(a=>a.id===body.id);
  if (existing) {
    if (existing.roleId!==body.roleId) throw statusError(409,'Este identificador corresponde a otro turno.');
    return existing;
  }
  // Two tabs may start the same replay with different UUIDs before either receives an answer.
  const previous=state.attempts.filter(a=>a.roleId===body.roleId);
  const launched=previous.find(a=>a.previousId===body.previousId);
  if (launched) return launched;
  const last=previous.at(-1);
  if (last && !last.completedAt) return last;
  if ((last?.id??null)!==body.previousId) throw statusError(409,'Se ha actualizado tu historial. Vuelve a abrir el turno.');
  const attempt={id:body.id,roleId:body.roleId,previousId:body.previousId,startedAt:now,completedAt:null,decisions:[]};
  state.attempts.push(attempt);
  return attempt;
}

function decide(state,body,now) {
  const attempt=state.attempts.find(a=>a.id===body.id);
  if (!attempt) throw unavailable();
  const scenario=byId.get(attempt.roleId);
  const index=scenario.steps.findIndex(step=>step.id===body.stepId);
  if (index<0 || !scenario.steps[index].options.some(option=>option.id===body.choiceId)) {
    throw statusError(400,'Elige una respuesta de esta situación.');
  }
  const saved=attempt.decisions[index];
  if (saved?.choiceId===body.choiceId) return attempt;
  if (index!==attempt.decisions.length) throw statusError(409,'Este turno ya está en otra decisión. Consulta su estado actual.');
  attempt.decisions.push({choiceId:body.choiceId});
  if (attempt.decisions.length===scenario.steps.length) attempt.completedAt=now;
  return attempt;
}

function roleShiftRequest(request,db=store,clock=()=>new Date()) {
  return campusWebRequest(request,db,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para probar un puesto.');
    if (!['employee','admin'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a los turnos.');
    if (request.method==='GET') {
      const id=new URL(request.url).searchParams.get('id');
      const state=await db.read(section(actor),initial);
      if (id===null) return {accountId:actor.id,...overview(state)};
      const attempt=state.attempts.find(item=>item.id===id);
      if (!attempt) throw unavailable();
      return {accountId:actor.id,attempt:view(attempt)};
    }
    if (request.method!=='POST') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,4096);
    if (!body || typeof body!=='object' || Array.isArray(body) || !validId(body.id)) throw statusError(400,'El turno indicado no es válido.');
    if (body.accountId!==actor.id) throw statusError(403,'Ha cambiado la cuenta activa. Vuelve a abrir el turno.');
    const allowed=body.action==='start'?['roleId','previousId']:body.action==='decide'?['stepId','choiceId']:null;
    if (!allowed || Object.keys(body).some(key=>!['action','id','accountId',...allowed].includes(key))) throw statusError(400,'La acción de turno no es válida.');
    const now=clock().toISOString();
    return db.update(section(actor),initial,state=>{
      const attempt=body.action==='start'?start(state,body,now):decide(state,body,now);
      return {accountId:actor.id,attempt:view(attempt)};
    });
  });
}

module.exports={roleShiftRequest,roleShiftSummary};
