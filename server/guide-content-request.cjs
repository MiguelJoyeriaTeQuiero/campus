'use strict';

const {campusWebRequest}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {store}=require('./store.cjs');
const {plates}=require('./guide-plates.cjs');
const {createHash}=require('node:crypto');
const {readGuideProgress}=require('./guide-progress-request.cjs');
const {serviceChapters}=require('../components/training/guide/chapters-service.js');
const {operationsChapters}=require('../components/training/guide/chapters-operations.js');
const {workshopChapters}=require('../components/training/guide/chapters-workshop.js');
const {resourceChapters}=require('../components/training/guide/chapters-resources.js');

// This catalog is internal training material. Only this authenticated route imports it.
const chapters=[...serviceChapters,...operationsChapters,...workshopChapters,...resourceChapters];
const catalog={chapters,plates};
const version=createHash('sha256').update(JSON.stringify(catalog)).digest('base64url');
function authorize(request,actor) {
  if (!actor) throw statusError(401,'Inicia sesión para leer la Guía Te Quiero.');
  if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a la guía.');
  if (request.method!=='GET') throw statusError(405,'Método no disponible.');
}
function guideContentRequest(request,db=store) {
  return campusWebRequest(request,db,actor=>{
    authorize(request,actor);
    return {accountId:actor.id,...catalog};
  });
}

function guideSessionRequest(request,db=store) {
  return campusWebRequest(request,db,async actor=>{
    authorize(request,actor);
    const headers=request.headers;
    const hasCatalog=headers.get('x-tq-guide-account')===encodeURIComponent(actor.id) &&
      headers.get('x-tq-guide-role')===actor.role && headers.get('x-tq-guide-version')===version;
    const response={user:actor,version};
    if (!hasCatalog) response.catalog=catalog;
    try {
      response.progress=await readGuideProgress(actor,db);
    } catch (error) {
      // The session has already been checked. The manual remains readable if only
      // private reading progress is temporarily unavailable.
      if (error.status!==503 && error.statusCode!==503) throw error;
      response.progress=null;
      response.progressError='No se pudieron cargar tus marcas de lectura.';
    }
    return response;
  });
}
module.exports={guideContentRequest,guideSessionRequest};
