'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');

test('Inicio reutiliza la lectura inicial y descarta las respuestas de otra identidad',async t=>{
  const {startHomeRead,readHomeForAccount}=await import('../components/training/home-read.mjs');
  const signal=new AbortController().signal,user={id:'ana',role:'employee'};
  const response=(id,role)=>Response.json({accountId:id,role,activity:{accountId:id}});
  const fetch=t.mock.method(global,'fetch',async()=>response('ana','employee'));
  const load=startHomeRead(signal);
  assert.equal((await readHomeForAccount(load,user,signal)).model.accountId,'ana');
  assert.equal(fetch.mock.callCount(),1);
  fetch.mock.mockImplementationOnce(async()=>response('ana','admin'));
  const other=startHomeRead(signal);
  assert.equal((await readHomeForAccount(other,user,signal)).model.role,'employee');
  assert.equal(fetch.mock.callCount(),3);
  fetch.mock.mockImplementationOnce(async()=>Response.json({}, {status:401}));
  assert.equal((await readHomeForAccount(startHomeRead(signal),user,signal)).model.accountId,'ana');
  fetch.mock.mockImplementation(async()=>Response.json({}, {status:401}));
  await assert.rejects(readHomeForAccount(startHomeRead(signal),user,signal),{status:401});
  fetch.mock.mockImplementation(async()=>response('otra','employee'));
  await assert.rejects(readHomeForAccount(startHomeRead(signal),user,signal),{status:403});
  const request=new AbortController(), aborted=startHomeRead(request.signal);
  request.abort();
  await assert.rejects(readHomeForAccount(aborted,user,request.signal),{name:'AbortError'});
});

test('un guardado de vídeo al salir del curso obliga a esperar la posición confirmada',async t=>{
  const {startHomeRead,playbackIsCurrent,trackPlaybackWrite,readLatestHomePlayback}=await import('../components/training/home-read.mjs');
  const signal=new AbortController().signal, user={id:'ana',role:'employee'};
  const fetch=t.mock.method(global,'fetch',async()=>Response.json({accountId:'ana',role:'employee',items:[{seconds:21}]}));
  const load=startHomeRead(signal);
  assert.equal(playbackIsCurrent(load.playbackRevision),true);
  const write=Promise.withResolvers();
  trackPlaybackWrite(write.promise);
  assert.equal(playbackIsCurrent(load.playbackRevision),false);
  const latest=readLatestHomePlayback(user,signal);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(fetch.mock.callCount(),1);
  write.resolve();
  assert.deepEqual(await latest,[{seconds:21}]);
  assert.equal(fetch.mock.calls[1].arguments[0],'/campus/aprendizaje/progreso?view=home');
  fetch.mock.mockImplementation(async()=>Response.json({accountId:'rosa',role:'employee',items:[]}));
  await assert.rejects(readLatestHomePlayback(user,signal),{status:403});
});
