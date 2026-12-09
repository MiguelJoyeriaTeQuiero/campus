'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {handleTraining}=require('../server/training.cjs');
const {createStore}=require('../server/supabase-store.cjs');
const {welcomeChecklists}=require('../shared/welcome-content.mjs');
const {oracleMotifs}=require('../shared/oracle-motifs.cjs');

const admin={id:'personas',role:'admin'};
function sessionBody(name='Luz') {
  return {id:randomUUID(),name,position:'Asesora de tienda',card:{
    seed:301,motif:'gema',palette:'atlantico',title:'Primera luz',message:'Bienvenida al equipo.'
  }};
}

function setup() {
  const rows=new Map();
  const reads=[];
  let revision=0;
  const store=createStore(async (rpc,args)=>{
    assert.equal(args.p_section,'onboardings-v1');
    if (rpc==='tq_read') {
      reads.push(args.p_room);
      if (!revision) return null;
      return {revision,votes:0,rows:structuredClone([...rows.values()].filter(row=>
        args.p_room===null || row.kind==='header' || row.parent===args.p_room))};
    }
    assert.equal(rpc,'tq_commit');
    if (revision!==args.p_revision) return false;
    for (const row of args.p_changes) rows.set(row.kind+':'+row.id,structuredClone(row));
    assert.equal(args.p_removed.length,0);
    if (args.p_changes.length) revision++;
    return true;
  },()=> 'isolated');
  const call=(method,body,actor=admin)=>handleTraining({method,parts:['onboardings'],body,actor,store});
  return {reads,call};
}

test('solo Personas tiene acceso a los nombres, respuestas y cartas de las acogidas',async()=>{
  const {call,reads}=setup();
  for (const method of ['GET','POST','PATCH']) {
    await assert.rejects(call(method,{},null),{status:401});
    await assert.rejects(call(method,{},{id:'empleada',role:'employee'}),{status:403});
  }
  assert.deepEqual(reads,[]);
  assert.deepEqual(await call('GET'),{sessions:[]});
  await assert.rejects(call('DELETE',{}),{status:405});
});

test('cada acogida conserva su puesto, carta y progreso sin sobrescribir otra al crear o reintentar',async()=>{
  const {call,reads}=setup();
  const first=sessionBody(),second=sessionBody('Ana');
  const [a,b]=await Promise.all([call('POST',first),call('POST',second)]);
  assert.equal(a.session.status,'in_progress');
  assert.deepEqual(a.session.card,first.card);
  assert.deepEqual(await call('POST',first),a);
  await assert.rejects(call('POST',{...first,name:'Otro nombre'}),{status:409});
  const progress={...a.session.progress,stage:3,completed:[0,1],choice:'alianza',reason:'Por mi abuela',
    answer:'Verdadero',checked:{[welcomeChecklists[3].items[0]]:true}};
  const patch={id:first.id,version:a.session.version,status:'in_progress',progress};
  const saved=await call('PATCH',patch);
  assert.deepEqual(await call('PATCH',patch),saved);
  assert.deepEqual(saved.session.progress,progress);
  assert.ok(reads.every(id=>id===first.id || id===second.id));
  const {sessions}=await call('GET');
  assert.equal(sessions.length,2);
  assert.deepEqual(sessions.find(s=>s.id===second.id),b.session);
  assert.equal(sessions.find(s=>s.id===first.id).position,first.position);
});

test('Personas puede asignar y recuperar cada figura del generador',async()=>{
  const {call}=setup();
  const motifs=Object.keys(oracleMotifs);
  assert.equal(motifs.length,12);
  for (const motif of motifs) {
    const body=sessionBody();
    const [title,message]=oracleMotifs[motif].verses[0];
    body.card={...body.card,motif,title,message};
    assert.deepEqual((await call('POST',body)).session.card,body.card);
  }
  const {sessions}=await call('GET');
  assert.deepEqual(sessions.map(session=>session.card.motif).sort(),[...motifs].sort());
});

test('las revisiones concurrentes se detectan y la carta revelada conserva el cierre original',async()=>{
  const {call}=setup();
  const {session}=await call('POST',sessionBody());
  const edit={id:session.id,version:session.version,status:'in_progress',progress:{...session.progress,stage:1}};
  const results=await Promise.allSettled([call('PATCH',edit),call('PATCH',{...edit,progress:{...edit.progress,stage:2}})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
  const latest=results.find(r=>r.status==='fulfilled').value.session;
  const close={id:session.id,version:latest.version,status:'completed',progress:{...latest.progress,stage:6,completed:[0,6]}};
  const finished=await call('PATCH',close);
  assert.ok(finished.session.finishedAt);
  assert.deepEqual(await call('PATCH',close),finished);
  const reveal={...close,version:finished.session.version,progress:{...close.progress,revealed:true}};
  const opened=await call('PATCH',reveal);
  assert.deepEqual(await call('PATCH',reveal),opened);
  assert.equal(opened.session.finishedAt,finished.session.finishedAt);
  assert.deepEqual(opened.session.progress.completed,[0,6]);
  await assert.rejects(call('PATCH',{...reveal,version:opened.session.version,progress:{...reveal.progress,reason:'editada'}}),{status:409});
  await assert.rejects(call('PATCH',{...edit,version:opened.session.version}),{status:409});
});

test('la API valida el formulario y el estado de cada actividad antes de guardar',async()=>{
  const {call}=setup();
  const data=sessionBody();
  for (const bad of [{name:''},{position:'a'.repeat(121)},{id:'nueva'},{card:{...data.card,seed:0}},
    {card:{...data.card,motif:'arbitrario'}},{card:{...data.card,message:'m'.repeat(241)}}]) {
    await assert.rejects(call('POST',{...data,...bad}),{status:400});
  }
  const {session}=await call('POST',data);
  const edit={id:data.id,version:session.version,status:'in_progress',progress:session.progress};
  for (const bad of [{stage:7},{checked:{desconocido:true}},{completed:[2,2]},
    {choice:'diamante'},{revealed:true},{prompt:4},{reason:'r'.repeat(501)}]) {
    await assert.rejects(call('PATCH',{...edit,progress:{...edit.progress,...bad}}),{status:400});
  }
  await assert.rejects(call('PATCH',{...edit,id:randomUUID()}),{status:404});
  await assert.rejects(call('PATCH',{...edit,status:'completed'}),{status:400});
  assert.deepEqual(await call('GET'),{sessions:[session]});
});
