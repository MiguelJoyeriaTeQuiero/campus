'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {handleAuth}=require('../server/auth.cjs');
const {encode,decode}=require('../server/campus-records.cjs');
const {roleShiftRequest,roleShiftSummary}=require('../server/role-shift-request.cjs');

async function setup() {
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const rows=new Map();
  const db={
    read(section,initial) { return rows.has(section)?decode(rows.get(section)):structuredClone(initial); },
    update(section,initial,change) {
      const state=this.read(section,initial), result=change(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  const origin='http://127.0.0.1:3100';
  async function login(profile) {
    const request={remoteAddress:'127.0.0.1',headers:new Headers()};
    const response=await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store:db});
    return {accountId:response.data.user.id,cookie:response.cookie.split(';')[0]};
  }
  const student=await login('celia'),other=await login('marta');
  async function fetchAs(actor,{body,id,source=origin}={}) {
    const req=new Request(origin+'/campus/turno/api'+(id?'?id='+id:''),{
      method:body?'POST':'GET',headers:{host:'127.0.0.1:3100',origin:source,'content-type':'application/json',
        'x-tq-peer-address':'127.0.0.1',cookie:actor?.cookie||''},
      body:body?JSON.stringify({accountId:actor?.accountId,...body}):undefined
    });
    const response=await roleShiftRequest(req,db);
    return {status:response.status,headers:response.headers,...await response.json()};
  }
  const command=(actor,body)=>fetchAs(actor,{body});
  const read=id=>fetchAs(student,{id});
  const start=(roleId='encargada-v1',previousId=null)=>({action:'start',roleId,previousId,id:randomUUID()});
  const answer=(id,stepId,choiceId)=>({action:'decide',id,stepId,choiceId});
  const summary=()=>roleShiftSummary(db,{id:student.accountId});
  return {db,student,other,login,fetchAs,command,read,start,answer,summary};
}

test('el turno es privado y una sesión previa pierde el acceso tras la baja',async()=>{
  const {db,student,other,fetchAs,command,read,start,answer}=await setup();
  const create=start();
  assert.equal((await fetchAs(null)).status,401);
  assert.equal((await fetchAs(student,{body:create,source:'https://otro.example'})).status,403);
  const page=await read();
  assert.equal(page.headers.get('cache-control'),'private, no-store');
  assert.equal(page.roles.length,2);
  assert.equal((await command(student,{...create,accountId:other.accountId})).status,403);
  assert.equal((await command(student,create)).status,200);
  assert.equal((await fetchAs(other,{id:create.id})).status,404);
  assert.equal((await command(other,answer(create.id,'apertura','reparto'))).status,404);
  assert.deepEqual((await fetchAs(other)).history,[]);
  db.update('training',{},state=>{state.people.find(p=>p.id===student.accountId).active=false;});
  assert.equal((await read(create.id)).status,401);
  assert.equal((await command(student,answer(create.id,'apertura','reparto'))).status,401);
});

test('el servidor conserva el orden, la rama elegida y el resultado al reintentar',async()=>{
  const {student,command,read,start,answer,summary}=await setup();
  const first=start();
  const a=await command(student,first);
  assert.deepEqual(a.attempt.current.options.map(Object.keys),[['id','label'],['id','label'],['id','label']]);
  assert.equal((await command(student,start())).attempt.id,a.attempt.id);
  const id=a.attempt.id;
  assert.equal((await command(student,{...first,roleId:'logistica-v1'})).status,409);
  assert.equal((await command(student,answer(id,'relevo','verbal'))).status,409);
  assert.equal((await command(student,answer(id,'apertura','ninguna'))).status,400);
  assert.equal((await command(student,{...answer(id,'apertura','reparto'),strong:true})).status,400);
  const choose=answer(id,'apertura','terminal');
  const [saved,duplicate]=await Promise.all([command(student,choose),command(student,choose)]);
  assert.deepEqual(saved.attempt,duplicate.attempt);
  assert.equal(saved.attempt.progress,1);
  assert.match(saved.attempt.current.context,/sin un referente/);
  assert.deepEqual((await read(id)).attempt,saved.attempt);
  assert.equal((await command(student,answer(id,'apertura','reparto'))).status,409);
  const mid=await summary();
  assert.equal(mid.nextAction.route,'turno/'+id);
  assert.deepEqual(mid.competencies,[]);
  await command(student,answer(id,'acompanar','guiar'));
  const done=await command(student,answer(id,'relevo','responsable'));
  assert.ok(done.attempt.completedAt);
  assert.equal(done.attempt.recommendation.route,'mostrador');
  assert.deepEqual(done.attempt.decisions.map(item=>item.strong),[false,true,true]);
  assert.equal(done.attempt.current,null);
  assert.deepEqual((await command(student,choose)).attempt,done.attempt);
  const finished=await summary();
  assert.equal(finished.nextAction,null);
  assert.equal(finished.competencies.length,3);
  assert.equal(finished.competencies[0].evidence[0].route,'turno/'+id);
  assert.equal((await read()).history.length,1);
  const replay=start('encargada-v1',id);
  const [again,racing]=await Promise.all([command(student,replay),command(student,start('encargada-v1',id))]);
  assert.equal(racing.attempt.id,again.attempt.id);
  assert.notEqual(again.attempt.id,id);
  assert.equal(again.attempt.progress,0);
  assert.deepEqual((await read(id)).attempt,done.attempt);
  assert.equal((await read()).roles[0].latest.id,again.attempt.id);
  assert.equal((await command(student,first)).attempt.id,id);
  assert.equal((await command(student,start())).attempt.id,id);
});

test('cada puesto guarda sus propias decisiones y la logística recomienda un siguiente paso',async()=>{
  const {student,command,read,start,answer,summary}=await setup();
  const manager=(await command(student,start())).attempt;
  const logistics=(await command(student,start('logistica-v1'))).attempt;
  assert.equal((await summary()).nextAction.route,'turno/'+logistics.id);
  const first=await command(student,answer(logistics.id,'recepcion','separar'));
  assert.match(first.attempt.current.context,/identificadas/);
  await command(student,answer(logistics.id,'aviso','esperar'));
  const done=await command(student,answer(logistics.id,'cierre','registro'));
  assert.equal(done.attempt.recommendation.route,'ensayo');
  assert.equal(done.attempt.decisions[0].skill.id,'trazabilidad');
  assert.equal((await read(manager.id)).attempt.progress,0);
  assert.equal((await summary()).nextAction.route,'turno/'+manager.id);
});

test('Personas puede recorrer un turno propio sin ocupar las prácticas del alumno',async()=>{
  const {login,fetchAs,command,read,start,answer}=await setup();
  const admin=await login('admin');
  assert.equal((await fetchAs(admin)).roles.length,2);
  const shift=(await command(admin,start())).attempt;
  assert.equal((await read(shift.id)).status,404);
  await command(admin,answer(shift.id,'apertura','reparto'));
  await command(admin,answer(shift.id,'acompanar','guiar'));
  const finished=await command(admin,answer(shift.id,'relevo','responsable'));
  assert.ok(finished.attempt.completedAt);
  assert.equal(finished.attempt.recommendation.route,'camino');
  assert.deepEqual((await read()).history,[]);
});
