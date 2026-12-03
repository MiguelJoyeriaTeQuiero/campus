'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {overview}=require('../server/activity-overview-request.cjs');

function fixture() {
  const person={id:'ana',role:'employee',email:'ana@example.test',active:true};
  const other={id:'leo',role:'employee',email:'leo@example.test',active:true};
  const course={id:'gestion-equipos',title:'Gestión de equipos'};
  const state={people:[person,other],courses:[course],enrollments:[{id:'ins-ana',personId:person.id,courseId:course.id}],
    editions:[],practiceRecords:[{personId:person.id,courseId:course.id,completed:['seguimiento']}],
    validationDemoInstalled:true,demoTrainingVersion:999};
  const room={id:'recuento',seats:{tienda:person},events:[]};
  const values={training:state,'team-rehearsals-v1':{rooms:[room]}};
  return {person,other,state,room,db:{async read(key,initial){return structuredClone(values[key]??initial);}}};
}

test('inicio prioriza un relevo propio y vuelve al módulo pendiente cuando pasa el turno',async()=>{
  const {db,person,other,room}=fixture();
  assert.equal((await overview(db,person,'home')).nextAction.route,'ensayo/recuento');
  assert.equal((await overview(db,other,'home')).nextAction,null);
  room.events.push({roleId:'tienda',decision:'Entregar datos',date:'2026-12-01T10:00:00Z'});
  const result=await overview(db,person,'home');
  assert.equal(result.nextAction.kind,'practica');
  assert.equal(result.nextAction.title,'Acompañar una incorporación');
  assert.equal((await overview(db,other,'record')).competencies.length,0);
});

test('el expediente recibe el relevo solo al cierre y los datos de empresa se limitan a Personas',async()=>{
  const {db,person,other,room,state}=fixture();
  const admin={id:'admin',role:'admin'};
  assert.equal((await overview(db,person,'record')).competencies.length,0);
  room.events=['tienda','logistica','zona'].map((roleId,i)=>({roleId,date:'2026-12-01T10:00:00Z',decision:'Decisión '+i}));
  const [skill]=(await overview(db,person,'record')).competencies;
  assert.equal(skill.evidence[0].detail,'Decisión 0');
  assert.equal(skill.next.route,'ensayo/recuento');
  assert.deepEqual((await overview(db,other,'record')).competencies,[]);
  assert.equal((await overview(db,admin,'home')).support.peopleNeedingSupport,0);
  await assert.rejects(overview(db,admin,'record'),{status:403});
  await assert.rejects(overview(db,null,'home'),{status:401});
  state.people[0].active=false;
  await assert.rejects(overview(db,person,'home'),{status:403});
});
