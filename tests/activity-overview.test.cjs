'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {overview,dashboard}=require('../server/activity-overview-request.cjs');
const {defaultPreferences}=require('../server/appearance-options.cjs');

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

test('inicio reúne actividad y vídeo con una sola lectura de formación y respeta permisos y fallos parciales',async()=>{
  const {db,person,state}=fixture(), calls=[];
  state.pathways=[];
  const course=state.courses[0], video='https://example.test/clip.mp4';
  course.contentUrl=video;
  const row={courseId:course.id,materialId:'@principal',seconds:14,duration:20,source:video,updatedAt:'2026-12-01'};
  let failure=null;
  const store={read:async(key,initial)=>{
    calls.push(key);
    if (key===failure) throw Object.assign(Error('no disponible'),{status:503});
    return key==='learning-progress:ana'?{items:[
      {...row,seconds:20,completed:true,updatedAt:'2026-12-03'},row,{...row,seconds:10,updatedAt:'2026-11-30'}
    ]}:db.read(key,initial);
  }};
  const model=await dashboard(store,person);
  assert.equal(model.role,'employee');
  assert.equal(model.activity.accountId,model.accountId);
  assert.deepEqual(model.appearance,{accountId:person.id,version:0,preferences:defaultPreferences(),procedures:[],customCover:null});
  assert.equal(model.progress.items[0].seconds,14);
  assert.equal(model.progress.items.length,1);
  assert.equal(calls.filter(s=>s==='training').length,1);
  failure='learning-progress:ana';
  assert.equal((await dashboard(store,person)).activity.nextAction.kind,'ensayo');
  assert.equal((await dashboard(store,person)).progress,null);
  failure='team-rehearsals-v1';
  const partial=await dashboard(store,person);
  assert.equal(partial.activity,null);
  assert.equal(partial.progress.items[0].courseId,course.id);
  failure='student-appearance:ana';
  const withoutAppearance=await dashboard(store,person);
  assert.equal(withoutAppearance.appearance,null);
  assert.equal(withoutAppearance.activity.nextAction.kind,'ensayo');
  assert.equal(withoutAppearance.progress.items[0].seconds,14);
  calls.length=0;failure=null;
  const admin=await dashboard(store,{role:'admin',id:'personas'});
  assert.equal(admin.progress,null);
  assert.equal(admin.appearance,null);
  assert.ok(calls.every(s=>!s.startsWith('learning-progress:') && !s.startsWith('student-appearance:')));
  calls.length=0;
  await assert.rejects(dashboard(store,null),{status:401});
  assert.deepEqual(calls,[]);
  state.people[0].active=false;
  await assert.rejects(dashboard(store,person),{status:403});
});

test('inicio valida insignias con la formación compartida y difiere las fotos privadas hasta verificar la cuenta',async()=>{
  const {db,person,state}=fixture(), calls=[];
  state.pathways=[];
  person.career={awards:[['Disponible','Logro alcanzado']]};
  const photo='data:image/jpeg;base64,imagen-de-la-cuenta';
  const preferences={...defaultPreferences(),cover:'gems',coverPosition:31,favoriteBadge:'Disponible',featuredBadges:['Disponible','Retirada']};
  const store={read:async(key,initial,partition)=>{
    calls.push({key,partition});
    // Older records may still have the photo in the header.
    if (key==='student-appearance:ana') return {version:4,preferences,customCover:photo};
    return db.read(key,initial,partition);
  }};
  const selected=await dashboard(store,person);
  assert.equal(selected.appearance.customCover,null);
  assert.deepEqual(selected.appearance.preferences,{...preferences,featuredBadges:['Disponible']});
  assert.equal(calls.filter(c=>c.key==='training').length,1);
  assert.deepEqual(calls.filter(c=>c.key==='student-appearance:ana'),[{key:'student-appearance:ana',partition:'display'}]);
  preferences.cover='custom';
  calls.length=0;
  const deferred=await dashboard(store,person);
  assert.deepEqual(deferred.appearance,{accountId:'ana',version:4,preferences:{cover:'custom',coverPosition:31},partial:true});
  assert.ok(!JSON.stringify(deferred).includes(photo));
  assert.deepEqual(calls.filter(c=>c.key==='student-appearance:ana'),[{key:'student-appearance:ana',partition:'display'}]);
});
