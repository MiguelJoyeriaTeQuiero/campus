'use strict';

const VERSION = 1;
const canaryDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit', day: '2-digit' });
const canaryToday = (instant = new Date()) => canaryDate.format(instant);

function offsetDate(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

// Called inside the training store's write transaction. Existing demo records
// and any user changes take precedence over the new examples.
function extendDemo(state, tools, day = canaryToday()) {
  if (state.demoTrainingVersion >= VERSION) return;
  const { personData, courseData, courseTerms, editionData, makeEnrollment, daysAfter } = tools;
  const people = [
    ['ines','Inés Vega','Tiendas','Tienda La Laguna','Embajadora de tienda','N1 Consolidado','Sara Medina'],
    ['omar','Omar León','Tiendas','Tienda La Laguna','Asesor de tienda','N0 Inicial','Inés Vega'],
    ['noa','Noa Marín','Logística','Centro logístico','Coordinadora de inventario','N2 Experto',''],
    ['elena','Elena Díaz','Personas','Oficina central','Técnica de Personas','N2 Experto',''],
    ['iris','Iris Delgado','Compras','Oficina central','Técnica de Compras','N1 Consolidado',''],
    ['joel','Joel Vera','Tiendas','Tienda Centro','Asesor de tienda','N0 Inicial','Sara Medina',false]
  ];
  const availablePeople = new Set(state.people.filter(p=>p.active!==false).map(p=>p.id));
  for (const [key,name,department,center,position,level,manager,active=true] of people) {
    const id='demo-'+key, email=key+'@campus.example';
    if (state.people.some(p=>p.id===id || p.email.toLowerCase()===email)) continue;
    state.people.push({id,...personData({name,email,department,center,position,level,manager,active})});
    if (active) availablePeople.add(id);
  }
  const courses=[
    { id:'demo-relevo',code:'TIE-031',title:'Relevo de turno en tienda',department:'Tiendas',modality:'Presencial',hours:2,accreditation:'checklist',minAttendance:100,validityMonths:3,contentUrl:'/materiales/demo/guia-relevo.html',description:'Prepara la entrega de turno, registra las tareas que siguen abiertas y comprueba con otra persona qué queda pendiente.' },
    { id:'demo-conciliacion',code:'FIN-014',title:'Conciliación de caja y cobros',department:'Finanzas',modality:'Mixta',hours:3,accreditation:'assessment',minAttendance:75,validityMonths:6,contentUrl:'/materiales/demo/conciliacion.html',description:'Compara el cierre de caja con el detalle de cobros y documenta las diferencias en un ejercicio de conciliación.' },
    { id:'demo-archivo',code:'TRA-003',title:'Registro de asistencias en la plantilla anterior',department:'Personas',modality:'Interna',hours:1,accreditation:'attendance',active:false,description:'Edición anterior del taller de registro de asistencias, conservada para consultar el historial.' }
  ];
  for (const course of courses) {
    if (!state.courses.some(c=>c.id===course.id || c.code===course.code)) state.courses.push({id:course.id,...courseData(course)});
  }
  const courseById=new Map(state.courses.map(course=>[course.id,course]));
  const paths=[
    { id:'demo-it-incorporacion',title:'Primeras semanas en tienda',position:'Asesor de tienda',level:'N0 Inicial',courseIds:['producto','demo-relevo','inventarios'] },
    { id:'demo-it-personas',title:'Acompañamiento a formadores internos',position:'Técnica de Personas',level:'N2 Experto',courseIds:['gestion-equipos','formadores'] }
  ];
  for (const path of paths) {
    if (!state.pathways.some(p=>p.id===path.id) && path.courseIds.every(id=>courseById.has(id))) state.pathways.push(path);
  }

  // Attendance samples use the terms frozen on each edition. Participants
  // are assigned only to newly created editions, never to a modified roster.
  function edition(key,courseId,title,start,end,status,center,trainer,capacity,cost,actualCost,rows) {
    const id='demo-ed-'+key, course=courseById.get(courseId);
    if (!course || course.active===false || state.editions.some(ed=>ed.id===id)) return;
    const date=n=>offsetDate(day,n);
    const ed={id,courseId,...editionData({title,startDate:date(start),endDate:date(end),status,center,trainer,capacity,cost,actualCost},course),...courseTerms(course)};
    if (status==='closed') Object.assign(ed,{closedAt:ed.endDate+'T16:00:00Z',closedBy:'personas'});
    state.editions.push(ed);
    for (const [personId,attendance,passed,evidence=''] of rows) {
      if (!availablePeople.has(personId)) continue;
      const enrollment=makeEnrollment(ed,personId);
      if (state.enrollments.some(e=>e.id===enrollment.id)) continue;
      if (attendance!==undefined) {
        const accredited=attendance>=ed.minAttendance && (ed.accreditation==='attendance'||(passed===true&&(ed.accreditation!=='checklist'||Boolean(evidence))));
        Object.assign(enrollment,{attendance,passed:passed??null,evidence,accredited,accreditedOn:accredited?ed.endDate:null,expiresOn:accredited?daysAfter(ed.endDate,ed.validityMonths):null});
      }
      state.enrollments.push(enrollment);
    }
  }
  edition('turno-cierre','demo-relevo','Relevo de turno · práctica observada',-80,-80,'closed','Tienda Centro','Equipo de tiendas',4,120,108,[
    ['celia',100,true,'Hoja de relevo revisada con la formadora.'],['demo-ines',100,true,'Verificación completa en el segundo turno.'],['demo-omar',50,false,'Pendiente de repetir la entrega del turno.']
  ]);
  edition('caja-historico','demo-conciliacion','Conciliación de caja · caso de cierre',-206,-205,'closed','Oficina central','Equipo de Finanzas',5,240,255,[
    ['marta',100,true,'Ejercicio de conciliación validado.'],['demo-iris',100,false,'Falta justificar una diferencia de cobro.']
  ]);
  edition('tutoria-oficinas','gestion-equipos','Acompañamiento de incorporaciones · oficinas',-4,5,'active','Oficina central','Departamento de Personas',6,180,null,[['marta'],['demo-elena'],['demo-iris']]);
  edition('caja-activa','demo-conciliacion','Conciliación de caja · actualización',-1,3,'active','Oficina central','Equipo de Finanzas',4,225,null,[['marta'],['demo-iris']]);
  edition('relevo-programado','demo-relevo','Relevo de turno · grupo de La Laguna',4,4,'planned','Tienda La Laguna','Equipo de tiendas',4,110,null,[['celia'],['demo-omar']]);
  edition('inventario-cierre','inventarios','Preparación del recuento · almacén',-3,-1,'active','Centro logístico','Equipo de Logística',3,90,null,[['demo-noa'],['demo-ines']]);
  const requests=[
    ['celia-relevo','celia','demo-relevo','approved',-7,'Quiero renovar la práctica de relevo antes del próximo cambio de turno.','Tienes plaza en el grupo de La Laguna.','demo-ed-relevo-programado'],
    ['celia-analitica','celia','analitica','declined',-14,'Me gustaría interpretar mejor el informe de ventas.','Esta edición prepara al equipo de oficina. Revisaremos contigo el informe de tienda en la próxima tutoría.'],
    ['marta-formadores','marta','formadores','pending',-2,'Voy a acompañar a una compañera nueva y quiero preparar una demostración de cierre.'],
    ['marta-concilia','marta','demo-conciliacion','approved',-8,'Quiero repasar las diferencias entre caja y tarjeta antes del siguiente cierre.','Estás inscrita en la actualización de caja.','demo-ed-caja-activa'],
    ['marta-metales','marta','metales','declined',-18,'Me gustaría ver cómo se documenta la tasación.','El taller está reservado al equipo de mostrador. Puedes revisar un ejemplo con Compras.']
  ];
  for (const [key,personId,courseId,status,age,reason,decisionNote='',editionId] of requests) {
    const id='demo-sol-'+key;
    if (!availablePeople.has(personId)||!courseById.has(courseId)||state.requests.some(r=>r.id===id)) continue;
    if (status==='pending'&&state.requests.some(r=>r.personId===personId&&r.courseId===courseId&&r.status==='pending')) continue;
    const request={id,personId,courseId,status,reason,decisionNote,createdAt:offsetDate(day,age)+'T10:00:00Z'};
    if (status!=='pending') Object.assign(request,{decidedAt:offsetDate(day,age+1)+'T12:00:00Z',decidedBy:'personas'});
    if (editionId) {
      if (!state.enrollments.some(e=>e.editionId===editionId&&e.personId===personId&&e.courseId===courseId)) continue;
      request.editionId=editionId;
    }
    state.requests.push(request);
  }
  state.practiceRecords??=[];
  for (const [personId,completed] of [['celia',['incorporacion']],['marta',['seguimiento']]]) {
    const courseId='gestion-equipos';
    if (state.enrollments.some(e=>e.personId===personId&&e.courseId===courseId)&&!state.practiceRecords.some(r=>r.personId===personId&&r.courseId===courseId)) state.practiceRecords.push({personId,courseId,completed});
  }
  state.demoTrainingVersion=VERSION;
}

module.exports={VERSION,extendDemo,canaryToday,offsetDate};
