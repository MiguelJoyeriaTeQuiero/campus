'use strict';

const {randomUUID}=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {visibleCourses}=require('./training.cjs');
const {courseVideoReference}=require('./course-lessons.cjs');
const {store}=require('./store.cjs');

const section='counter-procedures';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function initialState() {
  if (process.env.TQ_DEMO!=='1') return {procedures:[]};
  return {procedures:[{
    id:'demo-relevo-turno',title:'Relevo de turno en tienda',status:'published',version:1,
    updatedAt:new Date().toISOString(),keywords:['relevo','cambio de turno','encargo'],video:null,
    steps:[
      'Anota la referencia de la pieza o del encargo y la hora de su última actualización.',
      'Explica qué has comprobado y qué sigue pendiente. Si falta una confirmación, indica de quién depende.',
      'Acuerda con la persona que recibe el turno el siguiente paso, quién se encarga y a qué hora lo revisará.'
    ]
  }]};
}

function cleanText(value,max,message) {
  if (typeof value!=='string') throw statusError(400,message);
  const result=value.trim().normalize('NFC');
  if (!result || result.length>max) throw statusError(400,message);
  return result;
}

function videoLink(input,courseMap) {
  if (input==null) return null;
  const {courseId,materialId,seconds}=input;
  if (!Number.isSafeInteger(seconds) || seconds<0) throw statusError(400,'Indica el segundo en el que debe empezar el vídeo.');
  const course=courseMap.get(courseId);
  const material=course && courseVideoReference(course,materialId);
  if (!material) throw statusError(400,'Selecciona un vídeo visible del curso.');
  return {courseId,materialId,seconds,source:material.source};
}

function publicRecord(procedure,courseMap) {
  const {video,...details}=procedure;
  let link=null;
  if (video) {
    const course=courseMap.get(video.courseId);
    if (course && courseVideoReference(course,video.materialId)?.source===video.source) {
      link={courseId:video.courseId,materialId:video.materialId,seconds:video.seconds};
    }
  }
  return {...details,video:link};
}

function editableFields(body,courseMap) {
  const {keywords=[],steps}=body;
  const title=cleanText(body.title,160,'Escribe un título de hasta 160 caracteres.');
  if (!Array.isArray(keywords) || keywords.length>20) throw statusError(400,'Añade hasta 20 palabras clave.');
  const distinct=new Map();
  for (const word of keywords) {
    const trimmed=cleanText(word,60,'Cada palabra clave admite hasta 60 caracteres.');
    distinct.set(trimmed.toLocaleLowerCase('es'),trimmed);
  }
  if (!Array.isArray(steps) || steps.length<1 || steps.length>30) throw statusError(400,'Incluye entre 1 y 30 pasos.');
  return {title,keywords:[...distinct.values()],steps:steps.map(s=>cleanText(s,1200,'Escribe cada paso con un máximo de 1.200 caracteres.')),video:videoLink(body.video,courseMap)};
}

async function readProcedures(campusStore) {
  let state=await campusStore.read(section,null);
  if (!state && process.env.TQ_DEMO==='1') state=await campusStore.update(section,initialState(),s=>s);
  return state?.procedures || [];
}

function counterRequest(request,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para consultar el mostrador.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    const admin=actor.role==='admin';
    const {method}=request;
    if (method!=='GET' && !admin) throw statusError(403,'Solo Personas puede gestionar procedimientos.');
    if (!['GET','POST','PUT'].includes(method)) throw statusError(405,'Método no disponible.');
    const courses=await visibleCourses(campusStore,actor);
    const courseMap=new Map(courses.map(c=>[c.id,c]));
    if (method==='GET') {
      const records=(await readProcedures(campusStore)).filter(p=>admin || p.status==='published');
      return {procedures:records.map(p=>publicRecord(p,courseMap)).sort((a,b)=>a.title.localeCompare(b.title,'es'))};
    }

    const body=await readCommand(request,192*1024);
    if (!body || typeof body!=='object' || Array.isArray(body)) throw statusError(400,'Revisa el procedimiento.');
    const creating=method==='POST';
    const id=creating ? body.id ?? randomUUID() : body.id;
    if (typeof id!=='string' || (creating && !uuid.test(id))) throw statusError(400,'El identificador del procedimiento no es válido.');
    if (!creating && (!Number.isSafeInteger(body.expectedVersion) || body.expectedVersion<1)) throw statusError(400,'Indica qué versión del procedimiento estás editando.');
    const {status}=body;
    if (!['draft','published','archived'].includes(status) || (creating && status==='archived')) throw statusError(400,'Elige un estado válido para el procedimiento.');
    const fields=status==='archived'?{}:editableFields(body,courseMap);
    return campusStore.update(section,initialState(),state=>{
      const existing=state.procedures.find(p=>p.id===id);
      if (!existing && !creating) throw statusError(404,'Procedimiento no disponible.');
      if (existing && status==='draft' && existing.status!=='draft') throw statusError(409,'Solo puedes guardar como borrador un procedimiento que aún no se haya publicado.');
      const desired={...fields,status};
      const matches=existing && Object.entries(desired).every(([key,value])=>isDeepStrictEqual(existing[key],value));
      if (creating && existing && (!matches || existing.version!==1)) throw statusError(409,'Ya existe otro procedimiento con ese identificador.');
      if (!creating && existing.version!==body.expectedVersion && !(matches && existing.version===body.expectedVersion+1)) {
        throw statusError(409,'La ficha tiene una versión más reciente. Vuelve a abrirla para continuar.');
      }
      if (matches) return {procedure:publicRecord(existing,courseMap)};
      const changes={...desired,version:(existing?.version ?? 0)+1,updatedAt:new Date().toISOString()};
      const saved=existing ? Object.assign(existing,changes) : {id,...changes};
      if (!existing) state.procedures.push(saved);
      return {procedure:publicRecord(saved,courseMap)};
    });
  });
}

module.exports={counterRequest,readProcedures};
