'use strict';

const {handleGame, requireGameActor} = require('./game.cjs');
const {statusError} = require('./request-origin.cjs');
const {campusWebRequest, readCommand} = require('./campus-web-request.cjs');
const {store} = require('./store.cjs');

function rehearsalRequest(request, parts = []) {
  return campusWebRequest(request,store,async (user,context)=>{
    const actor = requireGameActor(user);
    if (actor.role !== 'admin') throw statusError(403, 'Esta acción corresponde al equipo de Personas.');
    const body = request.method === 'POST' ? await readCommand(request,16*1024) : {};
    return handleGame({method:request.method, parts:['rehearsals',...parts], body, store, actor, request:context});
  });
}

module.exports = {rehearsalRequest};
