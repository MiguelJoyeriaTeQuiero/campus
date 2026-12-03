'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {handleAuth}=require('../server/auth.cjs');
const {encode,decode}=require('../server/campus-records.cjs');
const {storeValidationRequest}=require('../server/store-validation-request.cjs');
const {teamInsightsRequest,reinforcementSummary,insightsAdminSummary}=require('../server/team-insights-request.cjs');

async function setup() {
  process.env.TQ_DEMO='1';process.env.TQ_DEMO_DATA='prototipo';
  const rows=new Map();
  const store={
    read:(section,initial)=>rows.has(section)?decode(rows.get(section)):structuredClone(initial),
    update(section,initial,change) {
      const state=this.read(section,initial);
      const result=change(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  const origin='http://127.0.0.1:3000';
  const authRequest={remoteAddress:'127.0.0.1',headers:new Headers()};
  const cookies={};
  for(const profile of ['admin','celia','marta']) {
    const login=await handleAuth({method:'POST',parts:['demo'],body:{profile},request:authRequest,store});
    cookies[profile]=login.cookie.split(';')[0];
  }
  async function call(handler,who,method,body,search='',source=origin) {
    const url=origin+(handler===teamInsightsRequest?'/campus/apoyo/api':'/campus/validaciones/api')+search;
    const request=new Request(url,{method,headers:{cookie:cookies[who] || '',host:'127.0.0.1:3000',
      origin:source,'content-type':'application/json','x-tq-peer-address':'127.0.0.1'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const res=await handler(request,store);
    return {status:res.status,body:await res.json()};
  }
  const api=(...args)=>call(teamInsightsRequest,...args);
  const validations=(...args)=>call(storeValidationRequest,...args);
  const original='demo-validacion-venta';
  const instruction={action:'assign',accountId:'admin',id:randomUUID(),reviewId:original,stepIndex:1,
    guidance:'Relaciona cada pieza con un gusto concreto.',exercise:'Ensaya dos frases que conecten cada opción con su preferencia.'};
  const rehearsal={action:'rehearse',accountId:'celia',id:instruction.id,response:'Propondría dos piezas y explicaría cómo encaja cada una con sus gustos.'};
  async function observe(checks,previousReviewId=original) {
    const overview=await validations('admin','GET');
    const enrollment=overview.body.assignments.find(a=>a.personId==='celia' && a.courseId==='venta-consultiva');
    const id=randomUUID();
    const result=await validations('admin','POST',{kind:'review',id,templateVersion:1,enrollmentId:enrollment.enrollmentId,
      previousReviewId,checks,note:'Observación independiente en el turno.'});
    assert.equal(result.status,200,JSON.stringify(result.body));
    return id;
  }
  return {api,validations,store,observe,instruction,rehearsal};
}

const employee={id:'celia',role:'employee'};
const admin={id:'admin',role:'admin'};

test('inicio prioriza por personas distintas con el paso pendiente y enlaza su versión y curso',async()=>{
  const courseId='venta y atención',steps=['Pregunta','Presenta','Cierra'];
  const state={courses:[{id:courseId,title:'Venta y atención'}],people:['celia','marta','sara'].map(id=>({id,active:true})),
    enrollments:['celia','celia','celia','marta','sara'].map((personId,i)=>({id:'mat-'+i,courseId,personId})),
    validationTemplates:[{courseId,version:2,steps}],validationReviews:[]};
  function record(enrollmentId,checks,templateVersion=2) {
    state.validationReviews.push({id:randomUUID(),enrollmentId,steps,checks,templateVersion});
  }
  assert.equal((await insightsAdminSummary(null,admin,state)).priorityStep,null);
  for(let i=0;i<3;i++)record('mat-'+i,[false,true,true]);
  record('mat-3',[true,false,true]);
  record('mat-4',[false,true,false],1);
  record('mat-4',[true,false,true]);
  const priority=(await insightsAdminSummary(null,admin,state)).priorityStep;
  assert.equal(priority.text,steps[1]);
  assert.equal(priority.courseTitle,state.courses[0].title);
  const url=new URL(priority.route,'https://campus.test/campus/');
  assert.equal(url.pathname,'/campus/apoyo');
  assert.equal(url.searchParams.get('curso'),courseId);
  assert.equal(url.searchParams.get('paso'),'2:1');
  assert.equal(url.hash,'#pasos-observados');
  for(const enrollment of state.enrollments)record(enrollment.id,[true,true,true]);
  assert.equal((await insightsAdminSummary(null,admin,state)).priorityStep,null);
});

test('el panel usa pasos y centros observados, controla cuentas y permite reintentar una asignación',async()=>{
  const {api,instruction,store}=await setup();
  assert.equal((await api('','GET')).status,401);
  const view=(await api('admin','GET')).body;
  assert.deepEqual(view.summary,{peopleNeedingSupport:1,stepsNeedingSupport:1,awaitingObservation:0});
  const course=view.courses.find(c=>c.id==='venta-consultiva');
  assert.equal(course.observed,3);assert.equal(course.needs,1);
  assert.deepEqual(course.steps.map(s=>[s.observed,s.needs]),[[1,0],[1,1],[1,0]]);
  assert.equal(course.steps[1].people[0].reviewId,instruction.reviewId);
  assert.deepEqual((await api('admin','GET',undefined,'?centro=inexistente')).body.courses,[]);
  assert.deepEqual((await api('celia','GET')).body.assignments,[]);
  assert.equal((await api('marta','GET')).body.courses,undefined);
  assert.equal((await reinforcementSummary(store,employee)).nextAction,null);
  assert.equal((await api('celia','POST',{...instruction,accountId:'celia'})).status,403);
  assert.equal((await api('admin','POST',{...instruction,accountId:'celia'})).status,403);
  assert.equal((await api('admin','POST',instruction,'','https://otro.example')).status,403);
  assert.equal((await api('admin','POST',{...instruction,stepIndex:0})).status,400);
  assert.equal((await api('admin','POST',instruction)).status,200);
  assert.equal((await api('admin','POST',instruction)).body.id,instruction.id);
  assert.equal((await api('admin','POST',{...instruction,id:randomUUID()})).body.id,instruction.id);
  assert.equal((await api('admin','POST',{...instruction,exercise:'Otro ejercicio.'})).status,409);
  const current=(await api('admin','GET')).body;
  assert.equal(current.courses[0].steps[1].people[0].assignmentId,instruction.id);
  assert.equal(current.assignments.length,1);
  assert.equal((await api('celia','GET')).body.assignments[0].comparison.stage,'assigned');
  assert.deepEqual((await api('marta','GET')).body.assignments,[]);
  assert.equal((await reinforcementSummary(store,employee)).nextAction.route,'apoyo/'+instruction.id);
});

test('el ensayo persiste, espera al observador y conserva el primer resultado posterior de ese paso',async()=>{
  const {api,store,observe,instruction,rehearsal}=await setup();
  await api('admin','GET');
  const before=store.read('training').enrollments;
  await api('admin','POST',instruction);
  assert.equal((await api('marta','POST',{...rehearsal,accountId:'marta'})).status,404);
  assert.equal((await api('admin','POST',{...rehearsal,accountId:'admin'})).status,403);
  assert.equal((await api('celia','POST',{...rehearsal,response:'Sí.'})).status,400);
  assert.equal((await api('celia','POST',rehearsal)).status,200);
  assert.equal((await api('celia','POST',rehearsal)).body.id,instruction.id);
  assert.equal((await api('celia','POST',{...rehearsal,response:'Otra respuesta distinta.'})).status,409);
  const own=async()=>(await api('celia','GET')).body.assignments;
  assert.equal((await own())[0].comparison.stage,'awaiting');
  assert.equal((await own())[0].practice.response,rehearsal.response);
  assert.equal((await insightsAdminSummary(store,admin)).awaitingObservation,1);
  assert.equal((await reinforcementSummary(store,employee)).nextAction,null);
  const again=await observe([true,false,true]);
  const next={...instruction,id:randomUUID(),reviewId:again};
  assert.equal((await own())[0].comparison.stage,'support');
  assert.equal((await api('admin','POST',{...instruction,id:randomUUID()})).status,409);
  assert.equal((await api('admin','POST',next)).status,200);
  assert.equal((await api('celia','POST',{...rehearsal,id:next.id})).status,200);
  await observe([true,true,true],again);
  const records=await own();
  assert.equal(records.find(a=>a.id===instruction.id).comparison.stage,'support');
  assert.equal(records.find(a=>a.id===next.id).comparison.stage,'independent');
  const skills=(await reinforcementSummary(store,employee)).competencies;
  assert.equal(skills.length,1);
  assert.deepEqual(skills[0].evidence.map(e=>e.route),['apoyo/'+next.id,'apoyo/'+instruction.id]);
  const dashboard=(await api('admin','GET')).body;
  assert.deepEqual(dashboard.summary,{peopleNeedingSupport:0,stepsNeedingSupport:0,awaitingObservation:0});
  assert.equal(dashboard.courses[0].needs,2);assert.equal(dashboard.courses[0].observed,9);
  assert.deepEqual(store.read('training').enrollments,before);
});

test('una observación previa al ensayo o un cambio de plantilla no se atribuyen al refuerzo',async()=>{
  const {api,validations,observe,instruction,rehearsal}=await setup();
  await api('admin','GET');
  await api('admin','POST',instruction);
  const passed=await observe([false,true,true]);
  const stage=async id=>(await api('celia','GET')).body.assignments.find(r=>r.id===id).comparison.stage;
  assert.equal(await stage(instruction.id),'alreadyObserved');
  const other={...instruction,id:randomUUID(),reviewId:passed,stepIndex:0};
  await api('admin','POST',other);
  await api('celia','POST',{...rehearsal,id:other.id});
  await validations('admin','PUT',{kind:'template',courseId:'venta-consultiva',expectedVersion:1,
    steps:['Observa el contexto.','Contrasta la necesidad.','Cierra con una pregunta.']});
  assert.equal(await stage(instruction.id),'alreadyObserved');
  assert.equal(await stage(other.id),'changed');
  assert.equal((await api('celia','POST',rehearsal)).status,409);
  assert.equal((await api('admin','GET')).body.summary.peopleNeedingSupport,0);
});
