'use strict';

const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {updateTraining,hasPractice}=require('./training.cjs');
const {statusError}=require('./request-origin.cjs');
const {isDeepStrictEqual}=require('node:util');
const {store}=require('./store.cjs');

function lessonGroupsRequest(request,campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para organizar el curso.');
    if (actor.role!=='admin') throw statusError(403,'Solo Personas puede organizar las lecciones.');
    const body=await readCommand(request,128*1024);
    if (!Array.isArray(body?.groups) || !Array.isArray(body.previous)) throw statusError(400,'Revisa las lecciones.');
    return updateTraining(campusStore,state=>{
      const current=state.courses.find(c=>c.id===body.courseId);
      if (!current) throw statusError(404,'Curso no disponible.');
      const available=new Set((current.materials || []).map(m=>m.id));
      if (current.contentUrl) available.add('@principal');
      if (hasPractice(current)) available.add('@practica');
      const names=new Set();
      const groups=body.groups.map(group=>{
        const title=typeof group?.title==='string'?group.title.trim():'';
        const key=title.toLocaleLowerCase('es');
        if (!title || title.length>100 || names.has(key) || !Array.isArray(group.ids) || !group.ids.length) throw statusError(400,'Cada lección necesita un nombre único y al menos un contenido.');
        names.add(key);
        for (const id of group.ids) if (!available.delete(id)) throw statusError(400,'Un material no existe o está en más de una lección.');
        return {title,ids:group.ids};
      });
      if (isDeepStrictEqual(current.lessonGroups || [],groups)) return {groups};
      if (!isDeepStrictEqual(current.lessonGroups || [],body.previous)) throw statusError(409,'Las lecciones han cambiado. Recarga el curso antes de editarlo.');
      current.lessonGroups=groups;
      return {groups:current.lessonGroups};
    });
  });
}
module.exports={lessonGroupsRequest};
