'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {serviceChapters}=require('../components/training/guide/chapters-service.js');
const {operationsChapters}=require('../components/training/guide/chapters-operations.js');
const {workshopChapters}=require('../components/training/guide/chapters-workshop.js');
const {resourceChapters}=require('../components/training/guide/chapters-resources.js');
const {indexGuide,searchGuide}=require('../components/training/guide-search.mjs');
const {plates}=require('../server/guide-plates.cjs');
const chapters=[...serviceChapters,...operationsChapters,...workshopChapters,...resourceChapters];
const entries=indexGuide(chapters);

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
