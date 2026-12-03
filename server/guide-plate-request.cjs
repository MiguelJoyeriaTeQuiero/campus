'use strict';

const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {campusWebRequest}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {store}=require('./store.cjs');
const {plates}=require('./guide-plates.cjs');

function guidePlateRequest(request,id,db=store) {
  return campusWebRequest(request,db,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para ver la ilustración.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a la guía.');
    if (request.method!=='GET') throw statusError(405,'Método no disponible.');
    if (typeof id!=='string' || !Object.hasOwn(plates,id)) throw statusError(404,'Ilustración no disponible.');
    const bytes=await readFile(path.join(process.cwd(),'server','guide-plates',plates[id].id+'.webp'));
    return new Response(bytes,{headers:{'Content-Type':'image/webp','Content-Length':String(bytes.length)}});
  });
}
module.exports={guidePlateRequest};
