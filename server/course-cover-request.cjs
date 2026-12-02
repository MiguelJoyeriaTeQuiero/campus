'use strict';

const {campusWebRequest,readCommand} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {visibleCourse} = require('./training.cjs');
const {jpegSource} = require('./jpeg.cjs');
const {store} = require('./store.cjs');

function courseCoverRequest(request,courseId,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para ver el curso.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    if (request.method==='PUT' && actor.role!=='admin') throw statusError(403,'Solo Personas puede cambiar la portada.');
    await visibleCourse(campusStore,actor,courseId);
    const section='course-cover:'+courseId;
    if (request.method==='GET') return campusStore.read(section,{src:null});
    if (request.method!=='PUT') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,720000);
    const src=jpegSource(body?.src,{maxLength:700000,maxWidth:1600,maxHeight:1000});
    if (!src && body?.src!==null) throw statusError(400,'Selecciona una foto de portada válida.');
    return campusStore.update(section,{src:null},state=>{state.src=src; return {src};});
  });
}
module.exports = {courseCoverRequest};
