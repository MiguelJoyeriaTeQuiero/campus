'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {materialVideo}=require('../server/material-links.cjs');

test('reconoce vídeos privados por nombre y enlaces directos por su ruta',()=>{
  const privatePath='/api/training/courses/curso/materials/7';
  assert.deepEqual(materialVideo(privatePath,'Venta en efectivo.MP4'),{provider:'file'});
  assert.deepEqual(materialVideo('https://example.test/guia.WebM?token=sample'),{provider:'file'});
  assert.equal(materialVideo(privatePath,'Ventas.pdf'),null);
  assert.equal(materialVideo('https://example.test/guia.pdf?nombre=curso.mp4'),null);
  assert.equal(materialVideo('/materiales/demo/conciliacion.html'),null);
});

test('utiliza la miniatura del vídeo de YouTube también con enlaces cortos',()=>{
  const expected={provider:'youtube',poster:'https://i.ytimg.com/vi/abcd1234ABC/hqdefault.jpg'};
  for (const href of ['https://youtu.be/abcd1234ABC?t=7','https://youtube.com/watch?v=abcd1234ABC','https://m.youtube.com/shorts/abcd1234ABC']) {
    assert.deepEqual(materialVideo(href),expected);
  }
  assert.equal(materialVideo('https://youtube.com.example.test/watch?v=abcd1234ABC'),null);
  assert.equal(materialVideo('https://youtube.com/watch?v=invalid'),null);
  assert.equal(materialVideo('javascript:alert(1)'),null);
});
