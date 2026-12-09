'use strict';

const { randomUUID } = require('node:crypto');
const {daysAfter, assignments, requirementsFor, setPosition, effectiveStage, jobName} = require('./career-plan.cjs');
const { materialHref } = require('./material-links.cjs');
const { VERSION: DEMO_VERSION, extendDemo, canaryToday, offsetDate } = require('./demo-training.cjs');

const PERSON_FIELDS = ['name', 'email', 'department', 'center', 'position', 'level', 'manager', 'active'];
const COURSE_FIELDS = ['code', 'title', 'department', 'modality', 'hours', 'description', 'contentUrl', 'accreditation', 'minAttendance', 'validityMonths', 'practiceKey', 'active'];
const EDITION_FIELDS = ['title', 'startDate', 'endDate', 'center', 'trainer', 'capacity', 'cost', 'actualCost', 'status'];
const AUDIENCE_FIELDS = ['center', 'department', 'position', 'level'];
const LEADERSHIP_PRACTICE = [
    {id:'seguimiento',title:'Preparar una conversación de seguimiento', duration:'4 min', lead:'Antes de hablar con una compañera, elige un momento concreto que ambas podáis recordar.', sections:[
      ['Observa el hecho','Describe qué viste o escuchaste. «Ayer explicaste a la clienta cómo guardar el collar» abre una conversación más precisa que «lo hiciste bien».'],
      ['Escucha su punto de vista','Pregunta «¿Cómo te sentiste al explicar los cuidados?» y deja que termine antes de proponer un cambio.'],
      ['Acordad el siguiente paso','Elige una acción pequeña y observable. Por ejemplo, acordad que en la próxima venta preguntará primero cómo piensa guardar la pieza.']],
      question:'Celia quiere comentar con una compañera cómo atendió ayer a una clienta. ¿Qué frase le permite empezar con un hecho observable?',
      options:['«Ayer, al entregar la pulsera, explicaste cómo abrir el cierre. ¿Cómo te sentiste?»','«Tienes que ser más profesional en el mostrador».','«Todo el mundo dice que atiendes bien».'],correct:0,why:'Nombrar una acción concreta permite que las dos personas hablen de la misma situación.'},
    {id:'incorporacion',title:'Acompañar una incorporación', duration:'5 min', lead:'Una tarea conocida resulta más sencilla para una persona nueva cuando puede observarla, practicarla y recibir una orientación concreta.', sections:[
      ['Haz una demostración breve','Escoge una sola tarea, como preparar una bandeja para presentar una pieza. Realízala despacio y explica las dos o tres decisiones importantes.'],
      ['Cede la práctica','Prepara una segunda pieza y deja que tu compañera repita la tarea. Observa el proceso y reserva un momento para las preguntas.'],
      ['Verificad juntas','Pídele que explique por qué tomó cada decisión. Reconoce un acierto y acordad qué repetirá en la próxima atención.']],
      question:'Después de enseñar a preparar una bandeja, ¿qué paso permite comprobar si la compañera ha aprendido?',
      options:['Pedirle que asienta si lo ha entendido.','Dejar que prepare otra bandeja y explique sus decisiones.','Preparar tú todas las bandejas del turno.'],correct:1,why:'La práctica observada permite detectar dudas concretas y ofrecer apoyo en el momento adecuado.'},
    {id:'acuerdo',title:'Cerrar el acuerdo de práctica', duration:'3 min', lead:'Una conversación se traduce en aprendizaje cuando las dos personas saben qué harán después y cuándo volverán a revisarlo.',sections:[
      ['Define una acción','Elegid una situación frecuente y un cambio pequeño que se pueda poner en práctica durante la próxima jornada.'],
      ['Acordad una revisión','Fijad un momento breve para comentar un ejemplo real y escuchar qué apoyo hace falta.']],
      question:'¿Cuál de estos acuerdos se puede revisar en el próximo turno?',
      options:['«Sé más resolutiva».','«Ya lo hablaremos algún día».','«En las próximas dos ventas, pregunta por el uso de la joya. Al acabar el turno comentamos un ejemplo».'],correct:2,why:'El acuerdo especifica una acción, una ocasión para practicar y un momento de revisión.'}
  ];

const stamp = () => new Date().toISOString();
const today = canaryToday;
const key = (prefix) => prefix + '-' + randomUUID();
const normalized = (value) => value.trim().normalize('NFC').toLocaleLowerCase('es');

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  error.statusCode = status;
  throw error;
}
function text(value, name, { required = false, max = 180 } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') fail(400, 'Revisa el campo «' + name + '».');
  value = value.trim().normalize('NFC');
  if (required && !value) fail(400, 'Completa el campo «' + name + '».');
  if (value.length > max) fail(400, 'El campo «' + name + '» admite hasta ' + max + ' caracteres.');
  return value;
}
function number(value, name, min, max, integer = false) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) fail(400, 'Indica un valor en «' + name + '».');
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) fail(400, 'Valor fuera de rango en «' + name + '».');
  return n;
}
function enumeration(value, options, name) {
  if (!options.includes(value)) fail(400, 'Selecciona un valor válido en «' + name + '».');
  return value;
}
function boolean(value, name) {
  if (typeof value !== 'boolean') fail(400, 'Valor incorrecto en «' + name + '».');
  return value;
}
function date(value, name) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'Indica una fecha en «' + name + '».');
  const parsed = new Date(value + 'T12:00:00Z');
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) fail(400, 'Fecha incorrecta en «' + name + '».');
  return value;
}
function url(value) {
  const raw = text(value, 'Enlace al contenido', { max: 2048 });
  if (!raw) return '';
  const href=materialHref(raw);
  if (!href) fail(400, 'Introduce un enlace válido que comience por https:// o http://.');
  return href;
}
function fields(old, patch, names) {
  return Object.fromEntries(names.map(n => [n, Object.hasOwn(patch, n) ? patch[n] : old?.[n]]));
}
function record(list, id, label) {
  const found = list.find(item => item.id === id);
  if (!found) fail(404, label + ' no disponible.');
  return found;
}
function list(value, name, max = 15000) {
  if (!Array.isArray(value) || value.length > max) fail(400, 'Revisa «' + name + '».');
  return value;
}
function checkBody(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'Se esperaba un formulario válido.');
  return value;
}

function personData(raw) {
  const email = normalized(text(raw.email, 'Correo', { required: true, max: 254 }));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'El correo electrónico es incorrecto.');
  return {
    name: text(raw.name, 'Nombre', { required: true }),
    email,
    department: text(raw.department, 'Departamento'),
    center: text(raw.center, 'Centro'),
    position: text(raw.position, 'Puesto'),
    level: text(raw.level, 'Nivel'),
    manager: text(raw.manager, 'Responsable'),
    active: boolean(raw.active ?? true, 'Activa')
  };
}

function courseData(raw, defaultCode) {
  return {
    code: text(raw.code || defaultCode, 'Código', { required: true, max: 48 }).toUpperCase(),
    title: text(raw.title, 'Nombre del curso', { required: true }),
    department: text(raw.department || 'Transversal', 'Departamento'),
    modality: text(raw.modality ?? 'Presencial', 'Modalidad'),
    hours: raw.hours === null ? null : number(raw.hours ?? 1, 'Duración', 0.1, 10000),
    description: text(raw.description, 'Descripción', { max: 8000 }),
    contentUrl: url(raw.contentUrl),
    practiceKey: enumeration(raw.practiceKey || '', ['', 'gestion-equipos'], 'Cuaderno de prácticas'),
    accreditation: raw.accreditation === null ? null : enumeration(raw.accreditation ?? 'attendance', ['attendance','assessment','checklist'], 'Acreditación'),
    minAttendance: raw.minAttendance === null ? null : number(raw.minAttendance ?? 100, 'Asistencia mínima', 0, 100),
    validityMonths: raw.validityMonths === null ? null : number(raw.validityMonths ?? 0, 'Meses de validez', 0, 1200, true),
    active: boolean(raw.active ?? true, 'Activo')
  };
}
function editionData(raw, course) {
  const startDate = date(raw.startDate, 'Fecha de inicio');
  const endDate = date(raw.endDate || startDate, 'Fecha de fin');
  if (endDate < startDate) fail(400, 'La fecha de fin debe ser igual o posterior al inicio.');
  return {
    title: text(raw.title || course.title, 'Nombre de la convocatoria', { required: true }),
    startDate, endDate,
    center: text(raw.center, 'Centro'), trainer: text(raw.trainer, 'Formador'),
    capacity: number(raw.capacity ?? 20, 'Plazas', 1, 100000, true),
    cost: number(raw.cost ?? 0, 'Coste previsto', 0, 100000000),
    actualCost: raw.actualCost == null || raw.actualCost === '' ? null : number(raw.actualCost, 'Coste real', 0, 100000000),
    status: enumeration(raw.status ?? 'planned', ['planned','active','closed'], 'Estado')
  };
}
function courseTerms(course) {
  return { hours: course.hours, accreditation: course.accreditation, minAttendance: course.minAttendance, validityMonths: course.validityMonths };
}

function emptyState() {
  return { people: [], courses: [], editions: [], enrollments: [], requests: [], pathways: [] };
}
function seedState() {
  const state = emptyState();
  if (process.env.TQ_DEMO !== '1') return state;
  if (process.env.TQ_DEMO_DATA === 'prototipo') {
    return structuredClone(require('./prototype-data.json'));
  }
  const people = [
    ['celia','Celia Ortega','Tiendas','Tienda Centro','Embajadora de tienda','N1 Consolidado','Sara Medina'],
    ['marta','Marta','Finanzas','Oficina central','Técnica de Contabilidad','N1 Consolidado',''],
    ['sara','Sara Medina','Tiendas','Zona norte','Manager de Zona II','N1 Consolidado','']
  ];
  state.people = people.map(([id,name,department,center,position,level,manager]) => ({
    id, ...personData({name,email:id + '@tequiero.demo',department,center,position,level,manager})
  }));
  const courses = [
    ['gestion-equipos','TIE-019','Gestión de equipos','Tiendas','Presencial',10,'attendance',75,'Practica conversaciones de seguimiento y acompaña a las nuevas incorporaciones de tienda.'],
    ['metales','TIE-007','Reconocimiento de metales y tasación','Tiendas','Taller interno',12,'checklist',100,'Identifica metales y documenta el reconocimiento de una pieza bajo la supervisión del taller.'],
    ['venta-consultiva','TIE-026','Venta consultiva y fidelización','Tiendas','Presencial',16,'checklist',75,'Escucha al cliente, presenta alternativas y prepara el seguimiento tras la venta.'],
    ['producto','TIE-008','Conocimiento avanzado de producto','Tiendas','Interna',12,'assessment',75,'Relaciona materiales y acabados con las preguntas del mostrador.'],
    ['reclamaciones','TIE-015','Reclamaciones y devoluciones complejas','Tiendas','Interna',8,'attendance',75,'Recoge la información de una incidencia y practica cómo explicar el siguiente paso.'],
    ['formadores','TRA-008','Formación de formadores','Transversal','Presencial',20,'attendance',75,'Prepara una demostración corta y guía la práctica de otra persona.'],
    ['inventarios','TIE-009','Control de inventarios, producto y efectivo','Tiendas','Interna',8,'checklist',75,'Organiza el inventario e investiga diferencias con tu responsable.'],
    ['blanqueo','OBL-005','Prevención del blanqueo de capitales','Transversal','Online',2,'assessment',100,'Revisa el material de la convocatoria y completa la evaluación.'],
    ['analitica','TRA-019','Analítica de datos aplicada al negocio','Finanzas','Online',20,'assessment',75,'Prepara un informe de seguimiento y explica las desviaciones.'],
    ['sage','CON-036','Formación SAGE 200','Finanzas','Online',20,'assessment',75,'Practica el registro y la conciliación de operaciones en un entorno de formación.'],
    ['cierres','CON-010','Cierres mensuales completos','Finanzas','Interna',8,'checklist',100,'Revisa el cierre, concilia los saldos y documenta los ajustes.']
  ];
  state.courses = courses.map(([id,code,title,department,modality,hours,accreditation,minAttendance,description]) => ({
    id,...courseData({code,title,department,modality,hours,accreditation,minAttendance,description,practiceKey:id==='gestion-equipos'?id:'',validityMonths:id==='blanqueo'?12:0})
  }));
  state.pathways = [
    {id:'it-tienda',title:'Embajadora de tienda · Hacia N2 Experto',position:'Embajadora de tienda',level:'N1 Consolidado',courseIds:['producto','metales','reclamaciones','venta-consultiva','formadores']},
    {id:'it-finanzas',title:'Contabilidad · Hacia N2 Experto',position:'Técnica de Contabilidad',level:'N1 Consolidado',courseIds:['sage','cierres','analitica','formadores']},
    {id:'it-manager',title:'Manager de Zona · Liderazgo de equipos',position:'Manager de Zona II',level:'N1 Consolidado',courseIds:['gestion-equipos','inventarios']}
  ];
  function addEdition(courseId, startDate, endDate, status, personIds, cost) {
    const c = record(state.courses, courseId, 'Curso');
    const id = 'ed-' + courseId;
    const edition = {id,courseId, ...editionData({startDate,endDate,status,cost,actualCost:status==='closed'?cost:null,capacity:12,center:c.department==='Finanzas'?'Oficina central':'Tienda Centro',trainer:courseId==='metales'?'Equipo de Taller':'Equipo de Formación'},c), ...courseTerms(c)};
    state.editions.push(edition);
    for (const personId of personIds) {
      const enrollment = makeEnrollment(edition, personId);
      if (status==='closed') Object.assign(enrollment,{attendance:100,passed:true,evidence:'Registro formativo de muestra',accredited:true,accreditedOn:endDate,expiresOn:daysAfter(endDate,edition.validityMonths)});
      state.enrollments.push(enrollment);
    }
  }
  const day=today(), at=offset=>offsetDate(day,offset);
  addEdition('gestion-equipos',at(-9),at(12),'active',['celia','sara'],1350);
  addEdition('venta-consultiva',at(18),at(29),'planned',['celia'],1920);
  addEdition('blanqueo',at(11),at(13),'planned',['celia','marta','sara'],0);
  addEdition('analitica',at(15),at(26),'planned',['marta'],1200);
  addEdition('producto',at(-61),at(-55),'closed',['celia'],220);
  addEdition('metales',at(-119),at(-117),'closed',['celia'],0);
  addEdition('reclamaciones',at(-34),at(-32),'closed',['celia'],350);
  addEdition('sage',at(-122),at(-86),'closed',['marta'],600);
  addEdition('cierres',at(-59),at(-58),'closed',['marta'],0);
  state.requests.push({id:'sol-celia',personId:'celia',courseId:'inventarios',reason:'Me gustaría preparar el próximo inventario de tienda.',status:'pending',decisionNote:'',createdAt:at(-5)+'T10:00:00Z'});
  return state;
}

function makeEnrollment(edition, personId) {
  return {id:edition.id + ':' + personId,courseId:edition.courseId,editionId:edition.id,personId,attendance:null,passed:null,evidence:'',accredited:false,accreditedOn:null,expiresOn:null};
}
function actorPerson(state, actor) {
  const person = state.people.find(p => p.id === actor.id && p.active);
  if (!person || (actor.email && normalized(actor.email) !== person.email)) fail(403, 'Tu acceso a formación no está activo.');
  return person;
}
function isValidCredit(row, day) {
  return row.accredited && (!row.expiresOn || row.expiresOn >= day);
}
function trainingScope(state, actor) {
  const admin = actor.role === 'admin';
  const me = admin ? null : actorPerson(state,actor);
  if (admin) return {admin,me,enrollments:state.enrollments,pathways:state.pathways};
  const enrollments = state.enrollments.filter(x => x.personId === me.id);
  const pathways = state.pathways.filter(p =>
    (!p.position || [p.position, ...(p.positionAliases || [])].some(position => normalized(position) === normalized(me.position))) &&
    (!p.level || normalized(p.level) === normalized(me.level))
  );
  const myCourses = new Set(enrollments.map(x=>x.courseId));
  const pathwayCourses = new Set(pathways.flatMap(p=>p.courseIds));
  const plan=state.careerPlan;
  const job=plan?.jobs.find(j=>j.id===me.jobId);
  const requiredCodes = new Set([...(plan?.common || []),...(job?.blocks.flatMap(b=>b.requirements) || [])].map(r=>r.code));
  return {admin,me,enrollments,pathways,myCourses,pathwayCourses,requiredCodes};
}

function courseList(courses,scope) {
  const visible = scope.admin ? courses : courses.filter(c => c.active || scope.myCourses.has(c.id) || scope.pathwayCourses.has(c.id) || scope.requiredCodes.has(c.code));
  return visible.map(c=>{
    const course={...c,hasPractice:hasPractice(c)};
    if (scope.admin) return course;
    if (c.materials) course.materials=c.materials.filter(item=>!item.hidden);
    if (c.lessonGroups || c.materialOrder) {
      const available=new Set((course.materials || []).map(item=>item.id));
      if (c.contentUrl) available.add('@principal');
      if (course.hasPractice && scope.myCourses.has(c.id)) available.add('@practica');
      if (c.materialOrder) course.materialOrder=c.materialOrder.filter(id=>available.has(id));
      if (c.lessonGroups) course.lessonGroups=c.lessonGroups.map(g=>({...g,ids:g.ids.filter(id=>available.has(id))})).filter(g=>g.ids.length);
    }
    return course;
  });
}

function prototypeDemo(state) {
  return state.prototypeSample === 1 || (process.env.TQ_DEMO === '1' && process.env.TQ_DEMO_DATA === 'prototipo');
}
function personWithPosition(person,plan,day) {
  const job=person.jobId && plan?.jobs.find(j=>j.id===person.jobId);
  return job ? {...person,position:jobName(job,effectiveStage(person,day))} : person;
}
function pathwayProgress(pathways,enrollments,day) {
  const completed=new Set(enrollments.filter(e=>isValidCredit(e,day)).map(e=>e.courseId));
  return pathways.map(path=>({...path,completed:path.courseIds.filter(id=>completed.has(id)).length,total:path.courseIds.length}));
}

function homeEdition({id,title,status,startDate,endDate,startPrecision,endPrecision,center,trainer}) {
  return {id,title,status,startDate,endDate,startPrecision,endPrecision,center,trainer};
}

function homeSnapshot(state,actor) {
  const day=today();
  const {admin,me,enrollments,pathways}=trainingScope(state,actor);
  const selectedIds=admin ? null : new Set(enrollments.map(row=>row.editionId));
  const editions=admin ? state.editions : state.editions.filter(e=>selectedIds.has(e.id));
  const open=editions.filter(e=>e.status!=='closed').sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const agenda=open.filter(e=>e.endDate>=day);
  const featured=agenda.find(e=>e.status==='active') || agenda[0];
  const result={
    prototypeDemo:prototypeDemo(state),agenda:agenda.slice(0,4).map(homeEdition),featured:featured ? homeEdition(featured) : null,
    pendingCount:state.requests.filter(r=>r.status==='pending' && (admin || r.personId===me.id)).length
  };
  if (admin) {
    const overdue=open.filter(e=>e.endDate<=day);
    return {...result,peopleCount:state.people.filter(p=>p.active!==false).length,openCount:open.length,
      plannedCost:editions.reduce((sum,e)=>sum+e.cost,0),overdueCount:overdue.length,firstOverdueId:overdue[0]?.id ?? null,
      hasActiveCourse:state.courses.some(c=>c.active!==false),hasAnyCourse:state.courses.length>0};
  }
  const byId=new Map(state.courses.map(c=>[c.id,c]));
  const byEdition=new Map(editions.map(e=>[e.id,e]));
  const achieved=enrollments.filter(row=>row.accredited);
  const plan=state.careerPlan;
  const required=plan ? assignments(plan,me,new Map(state.courses.map(c=>[c.code,c])),enrollments,byEdition,day) : [];
  let path;
  if (required.length) {
    path={title:personWithPosition(me,plan,day).position || 'Formación obligatoria',total:required.length,completed:required.filter(r=>r.status==='credited').length};
  } else {
    const options=pathwayProgress(pathways,enrollments,day);
    const selected=options.find(p=>p.completed<p.total) || options[0];
    if (selected) path={title:selected.title,total:selected.total,completed:selected.completed};
  }
  const recommended=[];
  for (const [id,source] of me.career?.recommendations || []) {
    const course=byId.get(id);
    if (course?.active) recommended.push({source,course:{id,title:course.title,hours:course.hours,modality:course.modality}});
  }
  return {...result,prototypeLearner:Boolean(me.prototypeLearner),
    starter:me.careerLevel==='adaptation' || /^(n0\b|adaptación\b|etapa de entrada\b)/i.test(me.level || ''),
    enrollmentCount:enrollments.length,accreditedCount:achieved.length,
    accreditedHours:achieved.reduce((sum,row)=>sum+Number(byEdition.get(row.editionId)?.hours ?? byId.get(row.courseId)?.hours ?? 0),0),
    path:path ?? null,recommended};
}

function snapshot(state, actor) {
  const scope=trainingScope(state,actor);
  const {admin,me,enrollments,pathways}=scope;
  const myEditions = new Set(enrollments.map(x => x.editionId));
  const day = today();
  const participantCounts = new Map();
  if (admin) for (const row of enrollments) participantCounts.set(row.editionId,(participantCounts.get(row.editionId) || 0)+1);
  const editions = state.editions.filter(x => admin || myEditions.has(x.id)).map(x => {
    if (admin) return {...x, participantCount:participantCounts.get(x.id) || 0};
    const {cost,actualCost, ...visible} = x;
    return visible;
  });
  const visiblePeople = (admin ? state.people : [me]).map(p=>personWithPosition(p,state.careerPlan,day));
  const result = {
    prototypeDemo:prototypeDemo(state),
    me:admin ? null : visiblePeople[0],
    people:visiblePeople,
    courses:courseList(state.courses,scope),
    editions, enrollments,
    requests:state.requests.filter(x => admin || x.personId === me.id),
    pathways:admin ? pathways : pathwayProgress(pathways,enrollments,day)
  };
  if (state.careerPlan) {
    const plan=state.careerPlan;
    result.careerPlan={version:plan.version,common:plan.common,jobs:admin ? plan.jobs : plan.jobs.filter(j=>j.id===me.jobId)};
    const byCode=new Map(state.courses.map(c=>[c.code,c]));
    const byEdition=new Map(editions.map(e=>[e.id,e]));
    const enrollmentsByPerson=Map.groupBy(enrollments,row=>row.personId);
    result.assignments=Object.fromEntries(visiblePeople.map(p=>[
      p.id,assignments(plan,p,byCode,enrollmentsByPerson.get(p.id) || [],byEdition,day)
    ]));
  }
  if (admin) {
    const hours = new Map(state.editions.map(x=>[x.id,x.hours]));
    result.budget = {
      planned:editions.reduce((sum,x)=>sum+x.cost,0),
      actual:editions.reduce((sum,x)=>sum+(x.actualCost??0),0),
      participants:state.enrollments.length,
      hours:state.enrollments.reduce((sum,x)=>sum+(x.accredited?(hours.get(x.editionId)||0):0),0)
    };
  }
  return result;
}
function savePerson(state, id, body) {
  const current = id ? record(state.people,id,'Persona') : null;
  const data = personData(fields(current,body,PERSON_FIELDS));
  if (state.people.some(p => p.email === data.email && p.id !== id)) fail(409, 'Ya existe una ficha con ese correo.');
  const person = {...current,...data};
  if (Object.hasOwn(body,'systemAccess')) person.systemAccess=boolean(body.systemAccess,'Acceso a sistemas');
  setPosition(state.careerPlan,person,body,today());
  if (current) {
    // A transfer or a deactivation ends the appointment, even if the person later returns.
    if (state.validationReviewers && (current.center!==person.center || !person.active)) {
      state.validationReviewers=state.validationReviewers.filter(r=>r.personId!==person.id);
    }
    return Object.assign(current,person);
  }
  person.id=key('persona');
  state.people.push(person);
  return person;
}
function saveCourse(state,id,body) {
  const current = id ? record(state.courses,id,'Curso') : null;
  let next = state.courses.length + 1;
  while (state.courses.some(c=>c.code==='TQ-'+String(next).padStart(3,'0'))) next++;
  const data = courseData(fields(current,body,COURSE_FIELDS),'TQ-'+String(next).padStart(3,'0'));
  if (current?.official && data.code!==current.code) fail(409,'El código vincula el curso a los requisitos del puesto y debe conservarse.');
  if (state.courses.some(c=>c.id!==id && c.code === data.code)) fail(409,'Ese código de curso ya está en uso.');
  if (current) return Object.assign(current,data);
  const course = {id:key('curso'),...data};
  state.courses.push(course);
  return course;
}
function savePathway(state,id,body) {
  const current = id ? record(state.pathways,id,'Itinerario') : null;
  const raw = fields(current,body,['title','position','level','courseIds']);
  const courseIds = [...new Set(list(raw.courseIds,'Cursos del itinerario'))];
  if (!courseIds.length) fail(400, 'Selecciona al menos un curso para el itinerario.');
  courseIds.forEach(cid=>record(state.courses,cid,'Curso'));
  const data = {title:text(raw.title,'Nombre del itinerario',{required:true}),position:text(raw.position,'Puesto'),level:text(raw.level,'Nivel'),courseIds};
  if (current) {
    if (current.position !== data.position) delete current.positionAliases;
    return Object.assign(current,data);
  }
  const item = {id:key('itinerario'),...data};
  state.pathways.push(item);
  return item;
}
function selectAudience(state,body) {
  const selected = new Set(list(body.personIds ?? [],'Participantes'));
  for (const id of selected) {
    const person = record(state.people,id,'Persona');
    if (!person.active) fail(409,'La persona '+person.name+' está de baja.');
  }
  if (body.audience) {
    const input = checkBody(body.audience);
    if (Object.keys(input).some(k => !AUDIENCE_FIELDS.includes(k))) fail(400,'El filtro de colectivo no es válido.');
    const options = AUDIENCE_FIELDS.map(k => [k, normalized(text(input[k],k))]).filter(([,value]) => value);
    if (options.length) {
      for (const person of state.people) {
        if (person.active && options.every(([k,v])=>normalized(person[k])===v)) selected.add(person.id);
      }
    }
  }
  return selected;
}
function enroll(state,edition,body,allowEmpty=false) {
  if (edition.status==='closed') fail(409,'Esta convocatoria ya está cerrada.');
  const selected = selectAudience(state,body);
  if (!selected.size && !allowEmpty) fail(400,'Selecciona personas o un colectivo con integrantes activos.');
  const existing = new Set(state.enrollments.filter(x=>x.editionId===edition.id).map(x=>x.personId));
  const additions = [...selected].filter(id=>!existing.has(id));
  if (existing.size + additions.length > edition.capacity) fail(409,'Las personas seleccionadas superan las plazas disponibles. Amplía el aforo o reduce la selección.');
  state.enrollments.push(...additions.map(id=>makeEnrollment(edition,id)));
  return {updated:additions.length};
}
function newEdition(state,body,source) {
  const courseId = source?.courseId ?? body.courseId;
  const course = record(state.courses,courseId,'Curso');
  if (!course.active) fail(409,'Activa el curso en el catálogo antes de convocarlo.');
  if (course.official && (course.hours==null || !course.accreditation || course.minAttendance==null))
    fail(409,'Completa la duración, el método de acreditación y la asistencia mínima en la ficha del curso antes de convocarlo.');
  const raw = fields(source ? {...source,status:'planned',actualCost:null} : null,body,EDITION_FIELDS);
  const data = editionData(raw,course);
  if (data.status==='closed') fail(400,'Registra la asistencia antes de cerrar la convocatoria.');
  const edition = {id:key('edicion'),courseId,...data,...courseTerms(course)};
  enroll(state,edition,body,true);
  state.editions.push(edition);
  return {...edition,participantCount:state.enrollments.filter(x=>x.editionId===edition.id).length};
}
function editEdition(state,id,body) {
  const edition = record(state.editions,id,'Convocatoria');
  const course = record(state.courses,edition.courseId,'Curso');
  if (body.courseId && body.courseId !== course.id) fail(409,'Cada convocatoria pertenece a un solo curso. Crea otra para cambiar de curso.');
  const data = editionData(fields(edition,body,EDITION_FIELDS),course);
  if (edition.status!=='closed' && data.status==='closed') fail(409,'Para cerrar la convocatoria, confirma los resultados desde Asistencia.');
  const count = state.enrollments.filter(x=>x.editionId===id).length;
  if (data.capacity < count) fail(409,'El aforo debe cubrir las inscripciones existentes.');
  if (edition.status==='closed' && data.status==='closed' && ['startDate','endDate'].some(k=>data[k]!==edition[k])) fail(409,'Reabre la convocatoria antes de modificar las fechas de su histórico.');
  if (edition.startDate !== data.startDate) delete edition.startPrecision;
  if (edition.endDate !== data.endDate) delete edition.endPrecision;
  Object.assign(edition,data);
  return {...edition,participantCount:count};
}
function trackAttendance(state,edition,body,actor) {
  if (edition.status==='closed') fail(409,'Reabre la convocatoria para corregir la asistencia.');
  const rows = list(body.rows ?? [],'Resultados');
  const close = boolean(body.close ?? false,'Cerrar convocatoria');
  const entries = state.enrollments.filter(r=>r.editionId===edition.id);
  const byPerson = new Map(entries.map(r=>[r.personId,r]));
  const seen = new Set();
  if (!rows.length && !close) fail(400,'Indica al menos un resultado.');
  const updates = [];
  for (const row of rows) {
    checkBody(row);
    const old = byPerson.get(row.personId);
    if (!old) fail(400,'Hay un resultado que no pertenece a esta convocatoria.');
    if (seen.has(row.personId)) fail(400,'Cada persona debe figurar una sola vez en esta operación.');
    seen.add(row.personId);
    const raw = fields(old,row,['attendance','passed','evidence']);
    const attendance = raw.attendance == null ? null : number(raw.attendance,'Asistencia',0,100);
    const passed = raw.passed == null ? null : boolean(raw.passed,'Evaluación superada');
    const evidence = text(raw.evidence,'Evidencia',{max:2000});
    const eligible = attendance !== null && attendance >= edition.minAttendance;
    const accredited = eligible && (edition.accreditation==='attendance' || (passed===true && (edition.accreditation!=='checklist' || !!evidence)));
    const accreditedOn = accredited ? (old.accreditedOn || today()) : null;
    const patch = {attendance,passed,evidence,accredited,accreditedOn,expiresOn:accreditedOn ? daysAfter(accreditedOn,edition.validityMonths) : null};
    updates.push([old,patch]);
  }
  if (close) {
    if (!entries.length) fail(409,'Añade al menos un participante antes de cerrar la convocatoria.');
    const patchByPerson = new Map(updates.map(([original,patch])=>[original.personId,patch]));
    for (const original of entries) {
      const result = patchByPerson.get(original.personId) ?? original;
      if (result.attendance === null) fail(409,'Queda asistencia sin registrar. Marca las ausencias con 0 antes de cerrar.');
      if (result.attendance>=edition.minAttendance && edition.accreditation!=='attendance' && result.passed===null) fail(409,'Faltan resultados de evaluación para cerrar la convocatoria.');
      if (result.attendance>=edition.minAttendance && edition.accreditation==='checklist' && result.passed && !result.evidence) fail(409,'Añade la referencia de la verificación práctica antes de cerrar.');
    }
  }
  for (const [old,patch] of updates) Object.assign(old,patch,{updatedAt:stamp(),updatedBy:actor.id});
  if (close) Object.assign(edition,{status:'closed',closedAt:stamp(),closedBy:actor.id});
  else if (edition.status==='planned' && rows.length) edition.status='active';
  return {updated:updates.length,status:edition.status};
}
function requestCourse(state,actor,body) {
  const person = actor.role==='admin' ? record(state.people,body.personId,'Persona') : actorPerson(state,actor);
  if (!person.active) fail(403,'El acceso de esta persona está desactivado.');
  const course = record(state.courses,body.courseId,'Curso');
  if (!course.active) fail(409,'El curso está archivado.');
  if (requirementsFor(state.careerPlan,person,today()).some(r=>r.code===course.code)) fail(409,'Esta formación ya está asignada por tu puesto. Consulta Mi camino.');
  const ongoing = state.enrollments.some(x=>x.personId===person.id && x.courseId===course.id && state.editions.some(ed=>ed.id===x.editionId && ed.status!=='closed'));
  if (ongoing) fail(409,'Ya tienes una convocatoria asignada para este curso.');
  if (state.requests.some(x=>x.personId===person.id && x.courseId===course.id && x.status==='pending')) fail(409,'Ya hay una solicitud pendiente para este curso.');
  const result = {id:key('solicitud'),personId:person.id,courseId:course.id,reason:text(body.reason,'Motivo',{max:2000}),status:'pending',decisionNote:'',createdAt:stamp()};
  state.requests.push(result);
  return result;
}
function decide(state,id,body,actor) {
  const item = record(state.requests,id,'Solicitud');
  const status = enumeration(body.status,['approved','declined'],'Decisión');
  const decisionNote = text(body.decisionNote,'Respuesta',{required:status==='declined',max:2000});
  if (item.status!=='pending') {
    if (item.status===status && item.decisionNote===decisionNote && (!body.editionId||body.editionId===item.editionId)) return item;
    fail(409,'Esta solicitud ya tiene una decisión registrada.');
  }
  if (body.editionId) {
    if (status!=='approved') fail(400,'La asignación requiere una solicitud aprobada.');
    const edition = record(state.editions,body.editionId,'Convocatoria');
    if (edition.courseId!==item.courseId) fail(400,'Selecciona una convocatoria del curso solicitado.');
    enroll(state,edition,{personIds:[item.personId]});
    item.editionId=edition.id;
  }
  return Object.assign(item,{status,decisionNote,decidedAt:stamp(),decidedBy:actor.id});
}
const saves = {people:savePerson,courses:saveCourse,pathways:savePathway};
function hasPractice(course) {
  return (course.practiceKey ?? (course.id==='gestion-equipos' ? 'gestion-equipos' : '')) === 'gestion-equipos';
}
function practice(state,actor,courseId,moduleId,body) {
  const course = record(state.courses,courseId,'Curso');
  if (!hasPractice(course)) fail(404,'El curso no tiene cuaderno de prácticas.');
  const admin = actor.role==='admin';
  const me = admin ? null : actorPerson(state,actor);
  if (!admin && !state.enrollments.some(e=>e.personId===me.id && e.courseId===courseId)) fail(403,'Debes tener una convocatoria asignada para abrir este cuaderno.');
  const records = state.practiceRecords ?? [];
  let progress = me && records.find(r=>r.personId===me.id && r.courseId===courseId);
  let response;
  if (moduleId!==undefined) {
    if (admin) fail(403,'La revisión de prácticas corresponde a una persona inscrita.');
    const module = record(LEADERSHIP_PRACTICE,moduleId,'Práctica');
    const option = number(body.optionIndex,'Respuesta',0,module.options.length-1,true);
    const correct = option === module.correct;
    if (!progress) {
      progress = {personId:me.id,courseId,completed:[]};
      records.push(progress);
      state.practiceRecords=records;
    }
    if (correct && !progress.completed.includes(moduleId)) progress.completed.push(moduleId);
    response = {correct,feedback:correct ? module.why : 'Repasa el ejemplo y vuelve a intentarlo. ' + module.why};
  }
  return {...response,modules:LEADERSHIP_PRACTICE.map(({id,title,duration,lead,sections,question,options})=>({id,title,duration,lead,sections,question,options,completed:!!progress?.completed.includes(id)}))};
}
function unfinishedWorkbook(state,actor) {
  const enrolled=new Set(state.enrollments.filter(row=>row.personId===actor.id).map(row=>row.courseId));
  for (const row of state.practiceRecords || []) {
    if (row.personId!==actor.id || !enrolled.has(row.courseId)) continue;
    const course=state.courses.find(item=>item.id===row.courseId);
    if (!course || !hasPractice(course)) continue;
    const next=LEADERSHIP_PRACTICE.find(step=>!row.completed.includes(step.id));
    if (next) return {title:next.title,detail:course.title,route:'practica/'+encodeURIComponent(course.id)};
  }
  return null;
}
async function findTrainingPerson(store,email) {
  if (typeof email !== 'string' || !email.trim()) return null;
  const state = await readTraining(store);
  return state.people.find(p=>p.email===normalized(email) && p.active) ?? null;
}
async function activePersonIds(store) {
  const {people} = await readTraining(store);
  return people.filter(person => person.active !== false).map(person => person.id);
}
function installDemo(state) {
  if (process.env.TQ_DEMO === '1' && process.env.TQ_DEMO_DATA === 'prototipo') return state;
  if (process.env.TQ_DEMO==='1') extendDemo(state,{personData,courseData,courseTerms,editionData,makeEnrollment,daysAfter});
  return state;
}
async function readTraining(store) {
  if (process.env.TQ_DEMO!=='1') return store.read('training',emptyState());
  const state=await store.read('training',null);
  if (process.env.TQ_DEMO_DATA === 'prototipo') {
    return state ?? store.update('training', seedState(), current => current);
  }
  if (state?.demoTrainingVersion>=DEMO_VERSION) return state;
  return store.update('training',seedState(),installDemo);
}
function updateTraining(store,change) {
  return store.update('training',seedState(),state=>{
    installDemo(state);
    return change(state);
  });
}
function coursesForActor(state,actor) {
  return courseList(state.courses,trainingScope(state,actor));
}
async function visibleCourses(store,actor) {
  return coursesForActor(await readTraining(store),actor);
}
async function visibleCourse(store,actor,courseId) {
  const state = await readTraining(store);
  const scope = trainingScope(state,actor);
  const candidate=state.courses.find(c=>c.id===courseId);
  const [course]=candidate ? courseList([candidate],scope) : [];
  if (!course) fail(404,'Curso no disponible.');
  return course;
}
async function moveCourseLesson(store,courseId,materialId,direction,expectedOrder) {
  const {courseLessonOrder,moveLesson}=require('./course-lessons.cjs');
  const sameOrder=(a,b)=>a.length===b.length && a.every((id,i)=>id===b[i]);
  return store.update('training',seedState(),state=>{
    const course=record(state.courses,courseId,'Curso');
    const order=courseLessonOrder({...course,hasPractice:hasPractice(course)});
    if (!order.includes(materialId)) fail(404,'El contenido ya no está disponible.');
    if (expectedOrder && !sameOrder(expectedOrder,order)) {
      if (expectedOrder.includes(materialId) && sameOrder(moveLesson(expectedOrder,course.lessonGroups,materialId,direction),order)) return {order};
      fail(409,'El orden ha cambiado. Revisa las lecciones y vuelve a intentarlo.');
    }
    course.materialOrder=moveLesson(order,course.lessonGroups,materialId,direction);
    return {order:course.materialOrder};
  });
}
async function handleMaterials({method,parts,body,actor,store,files}) {
  const [,courseId,,action] = parts;
  if (method !== 'GET' && actor.role !== 'admin') fail(403,'Solo Personas puede publicar materiales.');
  const course = await visibleCourse(store,actor,courseId);
  if (method === 'GET' && parts.length === 4) {
    const item = record(course.materials || [],action,'Material');
    if (item.kind !== 'file') fail(404,'Archivo no disponible.');
    return {href:await files.open(courseId,item)};
  }
  const payload = checkBody(body ?? {});
  if (method === 'PUT' && parts.length === 4) {
    const hidden = boolean(payload.hidden,'Visibilidad');
    return store.update('training',seedState(),s=>{
      const item=record(record(s.courses,courseId,'Curso').materials || [],action,'Material');
      item.hidden=hidden;
      return item;
    });
  }
  if (method !== 'POST' || parts.length > 4 || (action && action !== 'prepare')) fail(405,'Método no disponible.');
  if (action === 'prepare') {
    const file=files.fileSpec(payload.name,payload.size);
    const id=randomUUID();
    return {id,mime:file.mime,uploadUrl:await files.prepare(courseId,id,file)};
  }
  const title=text(payload.title,'Título',{required:true,max:140});
  const kind=enumeration(payload.kind,['file','link','text'],'Tipo');
  let item={id:randomUUID(),kind,title};
  if (kind==='file') {
    const file=files.fileSpec(payload.name,payload.size);
    await files.verify(courseId,payload.id,file);
    item={...item,id:payload.id,name:file.name,size:file.size};
  } else if (kind==='link') {
    item.href=url(text(payload.href,'Enlace',{required:true,max:2048}));
  } else {
    item.text=text(payload.text,'Contenido',{required:true,max:16000});
  }
  return store.update('training',seedState(),s=>{
    const target=record(s.courses,courseId,'Curso');
    const items=target.materials ??= [];
    const existing=items.find(m=>m.id===item.id || (!m.hidden && m.kind===kind && m.title===title && kind!=='file' && (kind==='link' ? m.href===item.href : m.text===item.text)));
    if (existing) return existing;
    items.push(item);
    return item;
  });
}
async function handleTraining({method,parts,body,actor,store,files=require('./course-files.cjs')}) {
  if (!actor) fail(401,'Inicia sesión para acceder a formación.');
  if (!['admin','employee'].includes(actor.role)) fail(403,'Tu cuenta no tiene acceso a formación.');
  const [collection,id,action] = parts;
  if (collection==='onboardings' && parts.length===1) {
    if (actor.role!=='admin') fail(403,'Solo el Departamento de Personas puede gestionar las acogidas.');
    return require('./onboardings.cjs').handleOnboardings(method,body,store);
  }
  if (method==='GET' && (collection==='bootstrap' || collection==='home') && parts.length===1) {
    const {id:userId,name,email,role}=actor;
    const state=await readTraining(store);
    return {user:{id:userId,name,email,role},snapshot:collection==='home' ? homeSnapshot(state,actor) : snapshot(state,actor)};
  }
  if (collection==='profile' && parts.length===1) return require('./profile-image.cjs').handleProfile(method,body,actor,store);
  if (collection==='courses' && action==='materials') return handleMaterials({method,parts,body,actor,store,files});
  if (method==='GET' && (!parts.length || (parts.length===1 && collection==='snapshot'))) return snapshot(await readTraining(store),actor);
  if (method==='GET' && collection==='practice' && parts.length===2) return practice(await readTraining(store),actor,id);
  if (method!=='POST' && method!=='PUT') fail(405,'Método no disponible.');
  const payload = checkBody(body ?? {});
  const selfRequest = method==='POST' && parts.length===1 && collection==='requests';
  const selfPractice = method==='POST' && parts.length===3 && collection==='practice';
  if (!selfRequest && !selfPractice && actor.role !== 'admin') fail(403,'Esta acción requiere el perfil de Personas.');
  return updateTraining(store,state=>{
    if (selfPractice) return practice(state,actor,id,action,payload);
    if (selfRequest) return requestCourse(state,actor,payload);
    if (Object.hasOwn(saves,collection)) {
      if (method==='POST' && parts.length===1) return saves[collection](state,null,payload);
      if (method==='PUT' && parts.length===2) return saves[collection](state,id,payload);
    }
    if (collection==='editions') {
      if (method==='POST' && parts.length===1) return newEdition(state,payload);
      if (method==='PUT' && parts.length===2) return editEdition(state,id,payload);
      if (method==='POST' && parts.length===3) {
        const edition = record(state.editions,id,'Convocatoria');
        if (action==='duplicate') return newEdition(state,payload,edition);
        if (action==='enroll') return enroll(state,edition,payload);
        if (action==='attendance') return trackAttendance(state,edition,payload,actor);
      }
    }
    if (method==='POST' && parts.length===3 && collection==='requests' && action==='decision') return decide(state,id,payload,actor);
    fail(404,'Operación no disponible.');
  });
}

module.exports = { handleTraining, findTrainingPerson, activePersonIds, visibleCourse, visibleCourses, coursesForActor, moveCourseLesson, readTraining, updateTraining, actorPerson, hasPractice, unfinishedWorkbook };


