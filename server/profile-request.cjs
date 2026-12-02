'use strict';

const {campusWebRequest,readCommand} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {handleProfile} = require('./profile-image.cjs');
const {store} = require('./store.cjs');

function profileRequest(request, profileStore = store) {
  return campusWebRequest(request,profileStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para guardar tu imagen de perfil.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    const body = request.method === 'PUT' ? await readCommand(request,192*1024) : {};
    return handleProfile(request.method,body,actor,profileStore);
  });
}

module.exports = {profileRequest};
