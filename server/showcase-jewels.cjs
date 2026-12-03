'use strict';

const {createHash} = require('node:crypto');
const sharp = require('sharp');
const {pieceIds, isMounted} = require('../shared/showcase-catalog.cjs');
const {statusError} = require('./request-origin.cjs');

const maxBytes = 1024 * 1024;
const maxSide = 1024;
const uploadBodyLimit = 4 * Math.ceil(maxBytes / 3) + 4096;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const imageError = () => statusError(400,'Sube una imagen PNG o WebP válida, de hasta 1 MB y 1024 píxeles por lado.');
const missing = () => statusError(404,'Esta fotografía no está disponible.');

function visibleInTray(jewel,actor) {
  return jewel.scope==='shared' || jewel.ownerId===actor.id;
}

function publicJewel({id,standId,label,scope}) {
  return {id,standId,label,scope,src:'/campus/escaparate/api?image='+encodeURIComponent(id)};
}

function trayJewels(state,actor) {
  return (state.jewels || []).filter(jewel=>visibleInTray(jewel,actor)).map(publicJewel);
}

function mountedJewels(state,composition) {
  const ids=new Set(composition.pieces.filter(isMounted).map(point=>point.jewelId));
  return (state.jewels || []).filter(jewel=>ids.has(jewel.id)).map(publicJewel);
}

function checkJewelPlacement(state,actor,point) {
  if (point.jewelId===undefined) return;
  const item=(state.jewels || []).find(jewel=>jewel.id===point.jewelId);
  if (!item || !visibleInTray(item,actor) || item.standId!==point.id || !isMounted(point)) {
    throw statusError(400,'Elige una joya de tu bandeja y colócala en su expositor.');
  }
}

async function prepareUpload(body,actor) {
  if (body.action!=='upload' || typeof body.id!=='string' || !uuid.test(body.id) || !pieceIds.includes(body.standId)) {
    throw statusError(400,'Revisa el expositor y los datos de la joya.');
  }
  const label=typeof body.label==='string' ? body.label.trim() : '';
  if (!label || label.length>80) throw statusError(400,'Escribe un nombre de hasta 80 caracteres para la joya.');
  const match=typeof body.image==='string' && /^data:image\/(png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.image);
  if (!match) throw imageError();
  const bytes=Buffer.from(match[2],'base64');
  if (!bytes.length || bytes.length>maxBytes || bytes.toString('base64')!==match[2]) throw imageError();
  const png=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));
  const webp=bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP';
  if (match[1]==='png' ? !png : !webp) throw imageError();
  let encoded;
  try {
    const image=sharp(bytes,{limitInputPixels:maxSide*maxSide,failOn:'warning'});
    const metadata=await image.metadata();
    if (metadata.format!==match[1] || metadata.width>maxSide || metadata.height>maxSide || metadata.pages>1) throw imageError();
    encoded=await image.rotate().webp({quality:90,alphaQuality:100}).toBuffer();
  } catch { throw imageError(); }
  const id=body.id;
  const jewel={id,label,standId:body.standId,ownerId:actor.id,scope:actor.role==='admin'?'shared':'personal'};
  const photo={id,digest:createHash('sha256').update(bytes).digest('hex'),data:encoded.toString('base64')};
  return {jewel,photo};
}

function addUpload(state,{jewel,photo}) {
  state.jewels??=[];
  state.jewelPhotos??=[];
  const existing=state.jewels.find(item=>item.id===jewel.id);
  if (existing) {
    const original=state.jewelPhotos.find(item=>item.id===jewel.id);
    if (existing.ownerId!==jewel.ownerId || existing.label!==jewel.label || existing.standId!==jewel.standId || original?.digest!==photo.digest) {
      throw statusError(409,'Hay otra subida con ese identificador. Vuelve a seleccionar la joya.');
    }
    return {jewel:publicJewel(existing)};
  }
  state.jewels.unshift(jewel);
  state.jewelPhotos.push(photo);
  return {jewel:publicJewel(jewel)};
}

function jewelImage(state,id,actor) {
  const jewel=(state.jewels || []).find(item=>item.id===id);
  if (!jewel) throw missing();
  if (!visibleInTray(jewel,actor) && !state.publications.some(item=>item.composition.pieces.some(point=>isMounted(point) && point.jewelId===id))) {
    throw missing();
  }
  const photo=state.jewelPhotos?.find(item=>item.id===id);
  if (!photo) throw missing();
  const content=Buffer.from(photo.data,'base64');
  return new Response(content,{headers:{'Content-Type':'image/webp','Content-Length':String(content.length)}});
}

module.exports={uuid,uploadBodyLimit,prepareUpload,addUpload,trayJewels,mountedJewels,checkJewelPlacement,jewelImage};
