'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {serviceChapters}=require('../components/training/guide/chapters-service.js');
const {operationsChapters}=require('../components/training/guide/chapters-operations.js');
const {workshopChapters}=require('../components/training/guide/chapters-workshop.js');
const {resourceChapters}=require('../components/training/guide/chapters-resources.js');
const {indexGuide,searchGuide}=require('../components/training/guide-search.mjs');
const {plates}=require('../server/guide-plates.cjs');
const {clearGuideContent,readGuideSession}=require('../components/training/guide-content-cache.mjs');
const {trackGuideWrite}=require('../components/training/guide-pending-writes.mjs');
const chapters=[...serviceChapters,...operationsChapters,...workshopChapters,...resourceChapters];
const entries=indexGuide(chapters);

const load=(fetcher,signal=new AbortController().signal)=>readGuideSession(signal,fetcher);
function reply(id,role='employee',extra={}) {
  return Response.json({user:{id,role},version:'version-1',progress:{accountId:id,role,revision:0,read:[],saved:[]},...extra});
}
const editorial={chapters:[{id:'acogida'}],plates:{}};

test('cada entrada confirma la sesión y el progreso; solo se puede reutilizar el contenido editorial',async t=>{
  clearGuideContent();
  t.after(clearGuideContent);
  let time=1000;
  t.mock.method(Date,'now',()=>time);
  const first=await load((url,options)=>{
    assert.equal(url,'/campus/guia/sesion');assert.deepEqual(options.headers,{});
    return reply('uno','employee',{catalog:editorial});
  });
  const second=await load((url,{headers})=>{
    assert.equal(headers['x-tq-guide-account'],'uno');assert.equal(headers['x-tq-guide-role'],'employee');
    assert.equal(headers['x-tq-guide-version'],'version-1');
    return reply('uno','employee',{progress:{accountId:'uno',role:'employee',revision:1,read:['acogida'],saved:[]}});
  });
  assert.equal(first.guide.chapters,second.guide.chapters);
  assert.deepEqual(second.guide.progress.read,['acogida']);
  time+=120000;
  await load((url,{headers})=>{assert.deepEqual(headers,{});return reply('uno','employee',{catalog:editorial});});
  await assert.rejects(load(()=>reply('uno','admin')),/esta cuenta/);
  await load((url,{headers})=>{assert.deepEqual(headers,{});return reply('dos','employee',{catalog:editorial});});
  await assert.rejects(load(()=>reply('uno')),/esta cuenta/);
  await load(()=>reply('uno','employee',{catalog:editorial}));
  await assert.rejects(load(()=>reply('uno','employee',{version:'version-2'})),/esta cuenta/);
});

test('la caché se invalida con acceso denegado y las respuestas tardías no restauran otra cuenta',async t=>{
  clearGuideContent();
  t.after(clearGuideContent);
  const start=Promise.withResolvers(),finish=Promise.withResolvers();
  const late=load(()=>{start.resolve();return finish.promise;});
  await start.promise;
  await load(()=>reply('dos','employee',{catalog:editorial}));
  finish.resolve(reply('uno','employee',{catalog:editorial}));
  await assert.rejects(late,{name:'AbortError'});
  for (const status of [401,403]) {
    await assert.rejects(load(()=>Response.json({message:'Acceso denegado'},{status})),{status});
    await load((url,{headers})=>{assert.deepEqual(headers,{});return reply('dos','employee',{catalog:editorial});});
  }
  await assert.rejects(load(()=>reply('dos','employee',{progress:{accountId:'uno',role:'employee'}})),{status:403});
  const controller=new AbortController(),started=Promise.withResolvers(),response=Promise.withResolvers();
  const cancelled=load(()=>{started.resolve();return response.promise;},controller.signal);
  await started.promise;controller.abort();response.resolve(reply('uno','employee',{catalog:editorial}));
  await assert.rejects(cancelled,{name:'AbortError'});
});

test('cambiar de ficha espera incluso un guardado pendiente de la página anterior',async t=>{
  clearGuideContent();t.after(clearGuideContent);
  const done=Promise.withResolvers();
  trackGuideWrite(done.promise);
  let networkCalls=0;
  const visit=load(()=>{networkCalls++;return reply('uno','employee',{catalog:editorial});});
  await Promise.resolve();
  assert.equal(networkCalls,0);
  done.resolve();await visit;
  assert.equal(networkCalls,1);
});

test('cada ficha tiene una dirección única, pasos y referencia al manual y cada capítulo un caso practicable',()=>{
  assert.equal(new Set(chapters.map(c=>c.id)).size,13);
  assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
  for (const chapter of chapters) assert.ok(chapter.topics.some(t=>t.case));
  for (const {id,topic} of entries) {
    assert.match(id,/^[a-z0-9-]{1,80}$/);
    assert.ok(topic.title && topic.lead && topic.steps.length);
    const pages=topic.pages.match(/\d+/g);
    assert.ok(pages && pages.every(p=>Number(p)>=1 && Number(p)<=100));
    if(topic.case) assert.ok(topic.case.options[topic.case.correct] && topic.case.why);
  }
  for(const id of Object.keys(plates)) assert.ok(entries.some(item=>item.id===id));
});

test('la consulta reconoce acentos, vocabulario cotidiano y códigos de dos letras completos',()=>{
  assert.ok(searchGuide(entries,'MOSQUETON').some(e=>e.id==='basicos-reasas-mosquetones'));
  assert.ok(searchGuide(entries,'¿Cómo limpio una joya?').some(e=>e.chapter.id==='limpieza'));
  assert.ok(searchGuide(entries,'kilates').some(e=>e.id==='metal-oro-quilates'));
  const tiny=indexGuide([{id:'demo',title:'Guía',topics:[
    {id:'a',title:'Contar piezas',steps:[]},{id:'b',title:'Protocolo de CO',steps:[]}
  ]}]);
  assert.deepEqual(searchGuide(tiny,'CO').map(e=>e.id),['b']);
  assert.deepEqual(searchGuide(entries,'xyzxyz'),[]);
});
