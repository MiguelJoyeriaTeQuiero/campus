'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const modulePromise = import('../components/training/competency-map-data.mjs');

const snapshot = {
  me:{id:'alumna'},
  courses:[
    {id:'venta',title:'Atención en tienda',department:'Tiendas'},
    {id:'gestion',title:'Gestión de equipos',hasPractice:true},
    {id:'caja',title:'Operaciones de caja'},
    {id:'contrastes',title:'Lectura de contrastes'},
    {id:'privado',title:'Curso de otra persona'}
  ],
  editions:[{id:'marzo',title:'Turno de marzo'},{id:'abril',title:'Turno de abril'}],
  enrollments:[
    {personId:'alumna',courseId:'venta',editionId:'marzo',accredited:true,accreditedOn:'2025-03-05',expiresOn:'2026-03-05'},
    {personId:'alumna',courseId:'venta',editionId:'abril',accredited:true,accreditedOn:'2026-04-04',expiresOn:'2027-04-04'},
    {personId:'alumna',courseId:'gestion',accredited:false},
    {personId:'otra',courseId:'privado',accredited:true}
  ],
  pathways:[{courseIds:['contrastes','caja']}],
  assignments:{
    alumna:[{courseId:'caja',status:'scheduled',editionId:'abril'}],
    otra:[{courseId:'privado',status:'pending'}]
  }
};

test('El mapa solo incorpora itinerario, inscripciones y observaciones de la persona de la sesión',async()=>{
  const {competencyNodes}=await modulePromise;
  const observations=[
    {personId:'otra',courseId:'venta',enrollmentId:'privado',reviews:[{note:'reseña privada',status:'validated'}]},
    {personId:'alumna',courseId:'venta',enrollmentId:'marzo:alumna',status:'support',
      reviews:[{note:'Practica la acogida',status:'support',createdAt:'2026-03-05',reviewerName:'Responsable'}]}
  ];
  const nodes=competencyNodes(snapshot,observations,[],'2026-07-01');
  assert.deepEqual(new Set(nodes.map(n=>n.id)),new Set(['course:venta','course:gestion','course:caja','course:contrastes']));
  assert.equal(nodes.find(n=>n.id==='course:contrastes').evidence.length,0);
  const sale=nodes.find(n=>n.id==='course:venta');
  assert.deepEqual(sale.evidence.map(e=>e.type),['Acreditación caducada','Acreditación de curso','Observación con apoyo']);
  assert.equal(sale.evidence[0].route,'convocatorias/marzo');
  assert.match(sale.evidence[2].detail,/Responsable.*Practica la acogida/);
  assert.doesNotMatch(JSON.stringify(nodes),/reseña privada/);
  assert.equal(sale.next.route,'validaciones?inscripcion=marzo%3Aalumna');
  assert.equal(nodes.find(n=>n.id==='course:gestion').next.route,'practica/gestion');
  assert.equal(nodes.find(n=>n.id==='course:caja').next.route,'convocatorias/abril');
});

test('Un turno simulado y una observación validada conservan su propio origen y destino', async()=>{
  const {competencyNodes}=await modulePromise;
  const activities=[{id:'comunicacion',title:'Comunicación',evidence:[{label:'Escucha activa',route:'turno?intento=abc'}],
    next:{label:'Volver al turno',route:'turno'}}];
  const observations=[{personId:'alumna',courseId:'gestion',enrollmentId:'ed:alumna',status:'validated',
    reviews:[{status:'validated',note:'Coordina el relevo de turno'}]}];
  const nodes=competencyNodes(snapshot,observations,activities);
  const simulated=nodes.find(n=>n.id==='comunicacion').evidence[0];
  const validated=nodes.find(n=>n.id==='course:gestion').evidence[0];
  assert.equal(simulated.type,'Simulación de puesto');
  assert.equal(simulated.route,'turno?intento=abc');
  assert.equal(validated.type,'Práctica validada en tienda');
  assert.equal(validated.route,'validaciones?inscripcion=ed%3Aalumna');
  assert.deepEqual(competencyNodes({...snapshot,me:null},observations,activities),[]);
});
