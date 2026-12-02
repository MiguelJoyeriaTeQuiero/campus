'use strict';

const {isDeepStrictEqual}=require('node:util');
const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {demoShareOrigins,statusError}=require('./request-origin.cjs');
const {actorPerson,updateTraining}=require('./training.cjs');
const {jpegSource}=require('./jpeg.cjs');
const {store}=require('./store.cjs');
const {demoCases}=require('./jeweler-eye-demo.cjs');
const demoPhotos=new Set(demoCases.flatMap(item=>item.views.map(view=>view.src)));
const demoAudio=new Set(demoCases.map(item=>item.audioUrl).filter(Boolean));

const section='jeweler-eye';
const endpoint='/campus/ojo-de-joyera/api';
const badgeGoal=6;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const empty=()=>({cases:[],media:[],learners:[]});
const learnerRecord=id=>({id,attempts:[],mastered:[],awarded:false});
const currentLearner=(state,id)=>state.learners.find(p=>p.id===id) || learnerRecord(id);
const unit=value=>Number.isFinite(value) && value>=0 && value<=1;
const invalid=message=>{throw statusError(400,message);};
const missing=()=>{throw statusError(404,'Esta pieza no está disponible.');};
const stale=()=>{throw statusError(409,'La pieza ha cambiado. Ábrela de nuevo para continuar.');};
const summary=learner=>({badgeGoal,badgeProgress:Math.min(badgeGoal,learner.mastered.length),badgeEarned:learner.mastered.length>=badgeGoal});

function splitCase(item) {
  const {views,audioUrl,...fields}=item;
  return {
    definition:{...fields,views:views.map(({label,alt})=>({label,alt})),hasAudio:Boolean(audioUrl)},
    media:{id:item.id,sources:views.map(view=>view.src),audioUrl:audioUrl || null}
  };
}
function demoState() {
  const state=empty();
  for (const sample of demoCases) {
    const {definition,media}=splitCase({...sample,demoExample:true});
    state.cases.push(definition);state.media.push(media);
  }
  return state;
}
async function readEye(db,partition) {
  const state=await db.read(section,null,partition);
  if (state) return state;
  if (process.env.TQ_DEMO!=='1') return empty();
  await db.update(section,demoState(),()=>null);
  return db.read(section,empty(),partition);
}
function getCase(state,id,admin) {
  const item=state.cases.find(c=>c.id===id);
  if (!item || (!admin && item.status!=='published')) missing();
  return item;
}

function field(value,max,required,label) {
  if (value==null && !required) return '';
  if (typeof value!=='string' || value.trim().length>max || (required && !value.trim())) invalid('Revisa '+label+'.');
  return value.trim();
}
function readTarget(input,n,required) {
  if (input==null && !required) return null;
  if (!input || !Number.isInteger(input.viewIndex) || input.viewIndex<0 || input.viewIndex>=n || !unit(input.x) || !unit(input.y) ||
      ![input.rx,input.ry].every(r=>Number.isFinite(r) && r>0 && r<=.5)) invalid('Marca una zona de referencia válida sobre la fotografía.');
  const {viewIndex,x,y,rx,ry}=input;
  return {viewIndex,x,y,rx,ry};
}
function audioSource(value,original) {
  if (value==null || value==='') return null;
  if (typeof value!=='string') invalid('Revisa el audio de taller.');
  if (value===original || (process.env.TQ_DEMO==='1' && demoAudio.has(value))) return value;
  if (value.length<=2048 && value.startsWith('https://')) {
    try {const url=new URL(value); if (url.hostname && !url.username && !url.password) return url.href;} catch {}
  }
  const match=value.length<=1400000 && /^data:audio\/(mpeg|mp3|mp4|m4a|x-m4a|wav|x-wav|wave|webm);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) invalid('Elige un audio MP3, M4A, WAV o WebM de hasta 1 MB, o un enlace HTTPS.');
  const [,format,encoded]=match, bytes=Buffer.from(encoded,'base64');
  const tag=(at,len)=>bytes.toString('ascii',at,at+len);
  let valid=false;
  if (format==='mpeg' || format==='mp3') valid=tag(0,3)==='ID3' || (bytes[0]===255 && (bytes[1]&224)===224);
  else if (['m4a','x-m4a','mp4'].includes(format)) valid=tag(4,4)==='ftyp';
  else if (format==='webm') valid=bytes.subarray(0,4).toString('hex')==='1a45dfa3';
  else valid=tag(0,4)==='RIFF' && tag(8,4)==='WAVE';
  if (!valid || bytes.length<12 || bytes.length>1048576 || bytes.toString('base64')!==encoded) invalid('El contenido del audio no coincide con su formato o tamaño.');
  return value;
}
function editable(body,original) {
  if (!['draft','published'].includes(body.status)) invalid('Elige borrador o publicado.');
  const published=body.status==='published';
  if (!Array.isArray(body.views) || body.views.length>3 || (published && !body.views.length)) invalid('La pieza admite de una a tres vistas antes de publicarse.');
  const views=body.views.map(view=>{
    if (!view || typeof view.src!=='string') invalid('Incluye una fotografía en cada vista.');
    const reusable=original?.sources.includes(view.src) || (process.env.TQ_DEMO==='1' && demoPhotos.has(view.src));
    const src=reusable ? view.src : jpegSource(view.src,{maxLength:700000,maxWidth:1600,maxHeight:1000});
    if (!src) invalid('Sube una fotografía JPG válida para esa vista.');
    const label=field(view.label,70,published,'el nombre de la vista');
    return {src,label,alt:field(view.alt || label,180,published,'la descripción de la fotografía')};
  });
  return splitCase({id:body.id,status:body.status,title:field(body.title,120,true,'el título'),
    prompt:field(body.prompt,800,published,'la misión'),explanation:field(body.explanation,1800,published,'la explicación de taller'),
    views,target:readTarget(body.target,views.length,published),audioUrl:audioSource(body.audioUrl,original?.audioUrl)});
}
function publicCase(item,learner) {
  const {id,title,status,version,demoExample=false}=item;
  const attempts=learner.attempts.filter(a=>a.caseId===id && a.caseVersion===version);
  return {id,title,status,version,demoExample,viewCount:item.views.length,attempted:attempts.length>0,completed:attempts.some(a=>a.correct),
    thumbnailUrl:item.views.length ? endpoint+'?image='+encodeURIComponent(id)+'&v='+version : null};
}
function feedback(item,media,attempt) {
  return {correct:attempt.correct,mark:attempt.mark,target:item.target,explanation:item.explanation,audioUrl:media.audioUrl};
}
function detail(item,media,learner,admin) {
  const result={...publicCase(item,learner),prompt:item.prompt,requireSecondView:item.target?.viewIndex>0,
    views:item.views.map((view,i)=>({...view,src:media.sources[i]}))};
  if (admin) return {...result,target:item.target,explanation:item.explanation,audioUrl:media.audioUrl};
  const last=learner.attempts.findLast(a=>a.caseId===item.id && a.caseVersion===item.version);
  if (last) result.feedback=feedback(item,media,last);
  return result;
}

async function saveCase(db,body,creating) {
  if (typeof body.id!=='string' || (creating && !uuid.test(body.id))) invalid('El identificador de la pieza no es válido.');
  if (!creating && (!Number.isSafeInteger(body.expectedVersion) || body.expectedVersion<1)) invalid('Indica la versión que estás editando.');
  const partition='case:'+body.id;
  const apply=state=>{
    const index=state.cases.findIndex(c=>c.id===body.id), current=state.cases[index];
    if (!current && !creating) missing();
    const original=state.media.find(m=>m.id===body.id);
    if (!creating && body.status==='archived') {
      if (current.status==='archived' && [current.version,current.version-1].includes(body.expectedVersion)) return {item:detail(current,original,learnerRecord(''),true)};
      if (current.version!==body.expectedVersion) stale();
      current.status='archived';current.version++;
      return {item:detail(current,original,learnerRecord(''),true)};
    }
    const {definition,media}=editable(body,original);
    const next={...definition,demoExample:current?.demoExample ?? false,version:current?.version || 1};
    const unchanged=current && isDeepStrictEqual(current,next) && isDeepStrictEqual(media,original);
    if (creating && current && !(unchanged && current.version===1)) stale();
    if (!creating && body.expectedVersion!==current.version && !(unchanged && body.expectedVersion+1===current.version)) stale();
    if (!unchanged) {
      if (current) {next.version=current.version+1;state.cases[index]=next;} else state.cases.push(next);
      if (original) Object.assign(original,media); else state.media.push(media);
    }
    return {item:detail(next,media,learnerRecord(''),true)};
  };
  // Only the edited case's images and the catalog index participate in this transaction.
  return db.updateWithHeader ? db.updateWithHeader(section,empty(),partition,apply) : db.update(section,empty(),apply);
}
async function ensureAward(db,actor,learner) {
  if (learner.mastered.length<badgeGoal || learner.awarded) return;
  await updateTraining(db,state=>{
    const person=actorPerson(state,actor);
    person.career??={};
    const awards=person.career.awards??=[];
    if (!awards.some(([name])=>name==='Ojo de joyera')) awards.push(['Ojo de joyera','Localizaste el detalle de taller en seis piezas distintas.']);
  });
  // If the second write is interrupted, the same idempotent award is repaired on the next visit.
  await db.update(section,empty(),state=>{
    const current=state.learners.find(p=>p.id===actor.id);
    if (current) current.awarded=true;
  },'person:'+actor.id);
}
function readMark(body,item) {
  const {viewIndex,x,y,seenViews}=body;
  if (!Number.isInteger(viewIndex) || viewIndex<0 || viewIndex>=item.views.length || !unit(x) || !unit(y)) invalid('Marca un punto dentro de una de las vistas.');
  if (item.target.viewIndex>0 && (!Array.isArray(seenViews) || seenViews.length>3 || !seenViews.includes(0)
    || !seenViews.includes(viewIndex) || !seenViews.some(i=>i>0) || seenViews.some(i=>!Number.isInteger(i) || i<0 || i>=item.views.length))) {
    invalid('Examina otra vista de la pieza antes de confirmar.');
  }
  return {viewIndex,x,y};
}
async function observe(db,actor,body) {
  if (body.accountId!==actor.id) throw statusError(403,'La cuenta ha cambiado. Abre de nuevo la pieza.');
  if (typeof body.attemptId!=='string' || !uuid.test(body.attemptId)) invalid('El identificador de la observación no es válido.');
  const assets=await readEye(db,'case:'+body.caseId);
  const pictured=getCase(assets,body.caseId,false);
  if (pictured.version!==body.caseVersion) stale();
  const media=assets.media.find(m=>m.id===pictured.id);
  const result=await db.update(section,empty(),state=>{
    const item=getCase(state,body.caseId,false);
    if (item.version!==pictured.version) stale();
    const mark=readMark(body,item);
    let learner=state.learners.find(p=>p.id===actor.id);
    if (!learner) {learner=learnerRecord(actor.id);state.learners.push(learner);}
    let attempt=learner.attempts.find(a=>a.id===body.attemptId);
    if (attempt && (attempt.caseId!==item.id || attempt.caseVersion!==item.version || !isDeepStrictEqual(attempt.mark,mark))) throw statusError(409,'Ya hay otra observación con ese identificador.');
    if (!attempt) {
      const {target}=item;
      const correct=mark.viewIndex===target.viewIndex && Math.hypot((mark.x-target.x)/target.rx,(mark.y-target.y)/target.ry)<=1;
      attempt={id:body.attemptId,caseId:item.id,caseVersion:item.version,mark,correct};
      learner.attempts.push(attempt);
      if (correct && !learner.mastered.includes(item.id)) learner.mastered.push(item.id);
    }
    return {response:{accountId:actor.id,feedback:feedback(item,media,attempt),completed:publicCase(item,learner).completed,...summary(learner)},learner};
  },'person:'+actor.id);
  await ensureAward(db,actor,result.learner);
  return result.response;
}

function jewelerEyeRequest(request,db=store) {
  return campusWebRequest(request,db,async (actor,context)=>{
    if (!actor) throw statusError(401,'Inicia sesión para abrir Ojo de joyera.');
    const admin=actor.role==='admin';
    if (!admin && actor.role!=='employee') throw statusError(403,'Tu cuenta no tiene acceso a esta actividad.');
    if (request.method==='GET') {
      const query=new URL(request.url).searchParams;
      const image=query.get('image'),id=image || query.get('id');
      if (image) {
        const state=await readEye(db,'case:'+image);
        const item=getCase(state,image,admin),src=state.media.find(m=>m.id===item.id)?.sources[0];
        if (!src) missing();
        if (src.startsWith('/')) return new Response(null,{status:307,headers:{Location:src}});
        const content=Buffer.from(src.slice('data:image/jpeg;base64,'.length),'base64');
        return new Response(content,{headers:{'Content-Type':'image/jpeg','Content-Length':String(content.length)}});
      }
      const personal=await readEye(db,admin?'index':'person:'+actor.id);
      const learner=currentLearner(personal,actor.id);
      if (!admin) await ensureAward(db,actor,learner);
      const base={accountId:actor.id,...summary(learner)};
      if (!id) return {...base,cases:personal.cases.filter(c=>admin || c.status==='published').map(c=>publicCase(c,learner))};
      const state=await readEye(db,'case:'+id),item=getCase(state,id,admin);
      return {...base,item:detail(item,state.media.find(m=>m.id===id),learner,admin),
        shareOrigins:admin ? demoShareOrigins(context.url) : undefined};
    }
    if (!['POST','PUT'].includes(request.method)) throw statusError(405,'Método no disponible.');
    if (!admin && request.method!=='POST') throw statusError(403,'Solo Personas puede gestionar las piezas.');
    const body=await readCommand(request,admin ? 3600000 : 4096);
    if (!body || typeof body!=='object' || Array.isArray(body)) invalid('Los datos de la pieza no son válidos.');
    if (!admin) return observe(db,actor,body);
    if (process.env.TQ_DEMO==='1') await readEye(db,'index');
    return saveCase(db,body,request.method==='POST');
  });
}
module.exports={jewelerEyeRequest};
