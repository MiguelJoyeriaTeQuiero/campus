'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {handleTraining}=require('../server/training.cjs');
const {canaryToday,offsetDate}=require('../server/demo-training.cjs');

const originalMode=process.env.TQ_DEMO;
test.before(()=>{process.env.TQ_DEMO='0';});
test.after(()=>{if(originalMode===undefined) delete process.env.TQ_DEMO; else process.env.TQ_DEMO=originalMode;});

test('Inicio limita la agenda a cuatro, conserva la sesión destacada y calcula los indicadores de Personas y alumno',async()=>{
  const day=canaryToday(), employee={role:'employee',id:'ana',name:'Ana',email:'ana@example.test'};
  const me={...employee,active:true,position:'Venta',level:'N0 Inicial',prototypeLearner:true,career:{recommendations:[['a','Tutora'],['z','Curso retirado']]}};
  const courses=[{id:'a',code:'A',active:true,hours:3,modality:'Tienda',title:'Atención',materials:[{text:'material privado'}]},
    {id:'z',code:'Z',active:false,hours:6,modality:'Presencial',title:'Retirado'}];
  const editions=Array.from({length:8},(_,i)=>({id:'s'+i,title:'Sesión '+i,courseId:'a',
    startDate:offsetDate(day,i-2),endDate:offsetDate(day,i-1),status:i===5?'active':'planned',cost:10,
    startPrecision:10,endPrecision:10,center:'Centro',trainer:'Formadora'}));
  editions.push({id:'cerrada',startDate:day,endDate:day,status:'closed',hours:2,cost:12});
  const enrollments=editions.map(e=>({personId:'ana',editionId:e.id,courseId:'a',accredited:e.id==='cerrada'}));
  enrollments.push({personId:'otra',editionId:'s0',courseId:'a'}, {personId:'ana',editionId:'borrada',courseId:'z',accredited:true});
  const state={prototypeSample:1,people:[me,{id:'otra',active:true},{id:'inactiva',active:false}],courses,editions,enrollments,
    pathways:[{title:'Tienda',position:'Venta',courseIds:['a','z','tercero']}],
    requests:[{personId:'ana',status:'pending'},{personId:'otra',status:'pending'},{personId:'ana',status:'approved'}]};
  let reads=0;
  const store={read:async()=>{reads++;return state;}};
  const get=actor=>handleTraining({method:'GET',parts:['home'],actor,store});
  const admin={id:'rrhh',role:'admin',name:'Personas',email:'personas@example.test'};
  for (const actor of [admin,employee]) {
    const {user,snapshot}=await get(actor);
    assert.deepEqual(user,actor);
    assert.deepEqual(snapshot.agenda.map(e=>e.id),['s1','s2','s3','s4']);
    assert.equal(snapshot.featured.id,'s5');
    assert.equal(snapshot.featured.startPrecision,10);
    assert.equal(snapshot.featured.cost,undefined);
    assert.equal(snapshot.prototypeDemo,true);
    assert.equal(snapshot.people,undefined);
    assert.equal(snapshot.courses,undefined);
    if(actor===admin) {
      assert.equal(snapshot.peopleCount,2);
      assert.equal(snapshot.pendingCount,2);
      assert.equal(snapshot.plannedCost,92);
      assert.equal(snapshot.openCount,8);
      assert.equal(snapshot.overdueCount,2);
      assert.equal(snapshot.firstOverdueId,'s0');
      assert.equal(snapshot.hasActiveCourse,true);
      assert.equal(snapshot.hasAnyCourse,true);
    } else {
      assert.equal(snapshot.plannedCost,undefined);
      assert.equal(snapshot.pendingCount,1);
      assert.equal(snapshot.enrollmentCount,10);
      assert.equal(snapshot.accreditedCount,2);
      assert.equal(snapshot.accreditedHours,8);
      assert.equal(snapshot.starter,true);
      assert.equal(snapshot.prototypeLearner,true);
      assert.deepEqual(snapshot.path,{title:'Tienda',completed:2,total:3});
      assert.deepEqual(snapshot.recommended,[{course:{id:'a',title:'Atención',hours:3,modality:'Tienda'},source:'Tutora'}]);
    }
  }
  assert.equal(reads,2);
  state.careerPlan={common:[{code:'A'}],jobs:[{id:'puesto',title:'Asesora',blocks:[]}]};
  me.jobId='puesto';
  assert.deepEqual((await get(employee)).snapshot.path,{title:'Asesora',completed:1,total:1});
  me.active=false;
  await assert.rejects(get(employee),{status:403});
  await assert.rejects(get(null),{status:401});
});

test('Inicio de una cuenta nueva conserva el alta inicial de cursos y la semana de bienvenida',async()=>{
  const person={role:'employee',id:'nueva',name:'Lara',active:true,level:'',email:'lara@example.test'};
  const state={people:[person],courses:[],editions:[],enrollments:[],requests:[],pathways:[]};
  const get=async actor=>(await handleTraining({method:'GET',parts:['home'],actor,store:{read:async()=>state}})).snapshot;
  const empty=await get(person);
  assert.deepEqual(empty.agenda,[]);
  assert.equal(empty.featured,null);
  assert.equal(empty.path,null);
  assert.equal(empty.enrollmentCount,0);
  assert.deepEqual(empty.recommended,[]);
  const admin={role:'admin',id:'rrhh'};
  const first=await get(admin);
  assert.equal(first.hasActiveCourse,false);
  assert.equal(first.hasAnyCourse,false);
  state.courses.push({id:'antiguo',active:false});
  const archived=await get(admin);
  assert.equal(archived.hasActiveCourse,false);
  assert.equal(archived.hasAnyCourse,true);
});
