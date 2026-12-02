'use strict';

const {createHash} = require('node:crypto');
const {space} = require('./supabase-store.cjs');
const {statusError} = require('./request-origin.cjs');
const bucket = 'tq-campus-materiales';
const maxBytes = 50 * 1024 * 1024;
const types = {
  pdf:'application/pdf', docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  mp4:'video/mp4', webm:'video/webm', mp3:'audio/mpeg', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp'
};

function fileSpec(name, size) {
  if (typeof name !== 'string' || name.length > 200 || /[\\/\x00-\x1f]/.test(name)) throw statusError(400,'Nombre de archivo no válido.');
  const ext = name.split('.').pop().toLowerCase();
  if (!Object.hasOwn(types,ext) || !name.includes('.')) throw statusError(400,'Selecciona un documento, imagen, audio o vídeo compatible.');
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) throw statusError(400,'El archivo debe tener contenido y ocupar como máximo 50 MB.');
  return {name,size,ext,mime:types[ext]};
}

function objectPath(courseId, id, ext) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || !Object.hasOwn(types,ext)) throw statusError(400,'Referencia de archivo no válida.');
  const course = createHash('sha256').update(courseId).digest('hex');
  return bucket+'/'+space()+'/'+course+'/'+id+'.'+ext;
}

function serviceUrl() {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!project || !secret || secret.startsWith('sb_publishable_') || secret === process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw statusError(503,'Para subir archivos, configura la URL de Supabase y la clave privada en el servidor del campus.');
  }
  const root = new URL('/storage/v1/',project);
  if (root.protocol !== 'https:' && !['127.0.0.1','localhost','[::1]'].includes(root.hostname)) throw statusError(503,'La conexión con los materiales requiere HTTPS.');
  return root;
}

async function request(path, method = 'GET', body) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const target = new URL(path,serviceUrl());
  const headers = {apikey:secret};
  if (!secret.startsWith('sb_secret_')) headers.Authorization='Bearer '+secret;
  if (body) headers['Content-Type']='application/json';
  return fetch(target,{method,headers,body:body && JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
}
async function privateBucket() {
  let res = await request('bucket/'+bucket);
  if (!res.ok) {
    const error = await res.json().catch(()=>({}));
    if (res.status !== 404 && Number(error.statusCode)!==404 && !/not found/i.test(error.message || '')) throw statusError(503,'No se pudo consultar el almacenamiento de materiales.');
    await request('bucket','POST',{id:bucket,name:bucket,public:false,file_size_limit:maxBytes,allowed_mime_types:[...new Set(Object.values(types))]});
    res = await request('bucket/'+bucket);
  }
  if (!res.ok || (await res.json()).public !== false) throw statusError(503,'El campus necesita un espacio privado para los materiales.');
}
function signedUrl(relative) {
  if (typeof relative !== 'string' || !relative.startsWith('/object/')) throw statusError(502,'No se recibió el enlace del archivo.');
  return new URL(relative.slice(1),serviceUrl()).href;
}
async function prepare(courseId, id, file) {
  await privateBucket();
  const res = await request('object/upload/sign/'+objectPath(courseId,id,file.ext),'POST',{});
  if (!res.ok) throw statusError(503,'No se pudo preparar la subida del archivo.');
  return signedUrl((await res.json()).url);
}
async function verify(courseId, id, file) {
  const res = await request('object/info/'+objectPath(courseId,id,file.ext));
  const info = res.ok ? await res.json() : {};
  const size=info.size ?? info.metadata?.size;
  const mime=info.content_type ?? info.contentType ?? info.mimetype ?? info.metadata?.mimetype;
  if (Number(size) !== file.size || mime !== file.mime) {
    throw statusError(409,'La subida no se ha completado con el tamaño y formato esperados.');
  }
}
async function open(courseId, item) {
  const file = fileSpec(item.name,item.size);
  const res = await request('object/sign/'+objectPath(courseId,item.id,file.ext),'POST',{expiresIn:3600});
  if (!res.ok) throw statusError(503,'No se pudo abrir el archivo. Vuelve a intentarlo.');
  const href = new URL(signedUrl((await res.json()).signedURL));
  if (['docx','pptx','xlsx'].includes(file.ext)) href.searchParams.set('download',file.name);
  return href.href;
}
module.exports = {fileSpec,prepare,verify,open};
