'use strict';

const {campusWebRequest}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {store}=require('./store.cjs');
const {plates}=require('./guide-plates.cjs');
const {serviceChapters}=require('../components/training/guide/chapters-service.js');
const {operationsChapters}=require('../components/training/guide/chapters-operations.js');
const {workshopChapters}=require('../components/training/guide/chapters-workshop.js');
const {resourceChapters}=require('../components/training/guide/chapters-resources.js');

// This catalog is internal training material. Only this authenticated route imports it.
const chapters=[...serviceChapters,...operationsChapters,...workshopChapters,...resourceChapters];
function guideContentRequest(request,db=store) {
  return campusWebRequest(request,db,actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para leer la Guía Te Quiero.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a la guía.');
    if (request.method!=='GET') throw statusError(405,'Método no disponible.');
    return {accountId:actor.id,chapters,plates};
  });
}
module.exports={guideContentRequest};
