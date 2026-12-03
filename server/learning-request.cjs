'use strict';

const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {coursesForActor,visibleCourses,visibleCourse,moveCourseLesson}=require('./training.cjs');
const {courseLessonOrder,courseVideoReference}=require('./course-lessons.cjs');
const {materialHref}=require('./material-links.cjs');
const {store}=require('./store.cjs');

function requireRole(actor,role) {
  if (!actor) throw statusError(401,'Inicia sesión para acceder al campus.');
  if (actor.role!==role) throw statusError(403,role==='admin'?'Solo Personas puede ordenar las lecciones.':'Esta opción corresponde al alumnado.');
}

function playable(course,id) {
  const video=courseVideoReference(course,id);
  return video?.provider==='file' ? video : null;
}

function publicPosition(course,video,row) {
  const {courseId,materialId,seconds,duration,updatedAt,completed}=row;
  return {courseId,materialId,seconds,duration,updatedAt,completed,courseTitle:course.title,title:video.title};
}

function playbackEvent(body) {
  if (!body || typeof body.courseId!=='string' || typeof body.materialId!=='string') throw statusError(400,'Selecciona un vídeo del curso.');
  const {seconds,duration,completed,sessionId,sequence,startedAt}=body;
  if (!Number.isFinite(seconds) || !Number.isFinite(duration) || seconds<0 || duration<=0 || seconds>duration || typeof completed!=='boolean') {
    throw statusError(400,'La posición del vídeo no es válida.');
  }
  if (sessionId==null && sequence==null && startedAt==null) return {seconds,duration,completed};
  if (typeof sessionId!=='string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionId)
      || !Number.isSafeInteger(sequence) || sequence<0 || !Number.isSafeInteger(startedAt) || startedAt<=0) {
    throw statusError(400,'La sesión de reproducción no es válida.');
  }
  return {seconds,duration,completed,sessionId,sequence,startedAt};
}

function isStale(previous,event) {
  if (!previous.sessionId || !event.sessionId) return false;
  if (event.sessionId===previous.sessionId) return event.sequence<=previous.sequence;
  // Two tabs may start within the same millisecond. Use one stable tie-breaker.
  return event.startedAt<previous.startedAt || (event.startedAt===previous.startedAt && event.sessionId<previous.sessionId);
}

async function readPlayback(actor,campusStore,training,home=false) {
  requireRole(actor,'employee');
  const [state,visible]=await Promise.all([
    campusStore.read('learning-progress:'+actor.id,{items:[]}), training || visibleCourses(campusStore,actor)
  ]);
  if (!state.items.length) return {items:[]};
  const courses=training ? coursesForActor(visible,actor) : visible;
  const byId=new Map(courses.map(c=>[c.id,c]));
  const items=[];
  for (const row of state.items) {
    if (home && (row.completed || !(row.seconds>0))) continue;
    const course=byId.get(row.courseId);
    const video=course && playable(course,row.materialId);
    if (video && row.source===video.source) items.push(publicPosition(course,video,row));
  }
  items.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  return {items:home?items.slice(0,1):items};
}

function progressRequest(request,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    requireRole(actor,'employee');
    const section='learning-progress:'+actor.id;
    if (request.method==='GET') {
      const home=new URL(request.url).searchParams.get('view')==='home';
      const progress=await readPlayback(actor,campusStore,null,home);
      return home ? {accountId:actor.id,role:actor.role,...progress} : progress;
    }
    if (request.method!=='PUT') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,8192);
    if (body?.accountId!==undefined && body.accountId!==actor.id) {
      throw statusError(403,'La cuenta ha cambiado. Vuelve a abrir el vídeo con tu sesión.');
    }
    const event=playbackEvent(body);
    const {courseId,materialId}=body;
    const course=await visibleCourse(campusStore,actor,courseId);
    const video=playable(course,materialId);
    if (!video) throw statusError(404,'El vídeo ya no está disponible.');
    if (materialId==='@principal' && body.sourceHref!==undefined && materialHref(body.sourceHref)!==video.source) {
      throw statusError(409,'El vídeo del curso ha cambiado. Abre de nuevo su ficha.');
    }
    return campusStore.update(section,{items:[]},state=>{
      const index=state.items.findIndex(row=>row.courseId===courseId && row.materialId===materialId);
      const previous=state.items[index];
      if (previous?.source===video.source && isStale(previous,event)) return {item:publicPosition(course,video,previous)};
      const row={...event,courseId,materialId,source:video.source,updatedAt:new Date().toISOString()};
      if (index===-1) state.items.push(row);
      else state.items[index]=row;
      return {item:publicPosition(course,video,row)};
    });
  });
}

function lessonOrderRequest(request,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    requireRole(actor,'admin');
    if (request.method==='GET') {
      const course=await visibleCourse(campusStore,actor,new URL(request.url).searchParams.get('courseId'));
      return {order:courseLessonOrder(course)};
    }
    if (request.method!=='PATCH') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,256*1024);
    if (!body || typeof body.courseId!=='string' || typeof body.materialId!=='string' || !['up','down'].includes(body.direction)) {
      throw statusError(400,'Selecciona el contenido que quieres mover.');
    }
    if (body.expectedOrder!==undefined && (!Array.isArray(body.expectedOrder) || body.expectedOrder.some(id=>typeof id!=='string'))) {
      throw statusError(400,'El orden de lecciones no es válido.');
    }
    return moveCourseLesson(campusStore,body.courseId,body.materialId,body.direction,body.expectedOrder);
  });
}

module.exports={progressRequest,lessonOrderRequest,readPlayback};
