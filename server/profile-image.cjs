'use strict';

const {statusError} = require('./request-origin.cjs');

const {jpegSource} = require('./jpeg.cjs');

function profileImage(value) {
  if (value === null) return null;
  if (value?.kind === 'avatar' && Number.isInteger(value.seed) && value.seed >= 0 && value.seed < 2**32) {
    const avatar={kind:'avatar',seed:value.seed};
    if (value.style !== undefined) {
      if (!['man','woman'].includes(value.style)) throw statusError(400,'Selecciona un estilo de avatar válido.');
      avatar.style=value.style;
    }
    return avatar;
  }
  if (value?.kind === 'photo') {
    const src = jpegSource(value.src,{maxLength:189999,maxWidth:320,maxHeight:320,square:true});
    if (src) return {kind:'photo',src};
  }
  throw statusError(400,'Selecciona una foto válida o genera un avatar.');
}

async function handleProfile(method, body, actor, store) {
  const section = 'profile-image:'+actor.role+':'+actor.id;
  if (method === 'GET') return store.read(section,{image:null});
  if (method !== 'PUT') throw statusError(405,'Método no disponible.');
  const image = profileImage(body?.image);
  return store.update(section,{image:null},state => {state.image=image; return {image};});
}
module.exports = {handleProfile};
