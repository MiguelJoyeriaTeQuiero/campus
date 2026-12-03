'use strict';

const {randomUUID} = require('node:crypto');
const {campusWebRequest, readCommand} = require('./campus-web-request.cjs');
const {demoShareOrigins, statusError} = require('./request-origin.cjs');
const {store} = require('./store.cjs');
const {pieceIds, defaultComposition, isMounted, canPublish, sameComposition, validPlacement} = require('../shared/showcase-catalog.cjs');
const {uuid,uploadBodyLimit,prepareUpload,addUpload,trayJewels,mountedJewels,checkJewelPlacement,jewelImage} = require('./showcase-jewels.cjs');

const section = 'five-second-showcase';
const durationMs = 5000;
const emptyStats = () => ({total:0, matches:0, none:0, counts:Object.fromEntries(pieceIds.map(id=>[id,0]))});

function initialState() {
  const publications = [];
  if (process.env.TQ_DEMO === '1') {
    publications.push({
      id:'demo-taller', authorId:null, authorName:'Taller de demostración', demo:true,
      publishedAt:'2026-12-03T00:00:00.000Z',
      composition:{leadId:'aros', pieces:defaultComposition.pieces.map(p=>({...p,x:1-p.x}))},
      stats:emptyStats()
    });
  }
  return {publications, people:[], jewels:[], jewelPhotos:[]};
}

function compositionFrom(input,state,actor) {
  const layout=input?.pieces;
  if (!validPlacement(layout)) {
    throw statusError(400,'Coloca los cuatro expositores dentro de la vitrina y deja espacio entre sus bases.');
  }
  if (input.leadId!==null && !layout.some(p=>p.id===input.leadId && isMounted(p))) {
    throw statusError(400,'Elige como protagonista una joya colocada en la vitrina.');
  }
  // An entry's order in the payload must not reveal the selected piece.
  const pieces = pieceIds.map(id=>{
    const point=layout.find(piece=>piece.id===id);
    checkJewelPlacement(state,actor,point);
    const {x,y,mounted,jewelId}=point;
    return {id,x,y,...(mounted!==undefined && {mounted}),...(jewelId!==undefined && {jewelId})};
  });
  return {leadId:input.leadId, pieces};
}

function findPublication(state,id) {
  const item = state.publications.find(item=>item.id===id);
  if (!item) throw statusError(404,'Este escaparate no está disponible.');
  return item;
}

function summary(item,actor,attempt) {
  const own = item.authorId === actor.id;
  const base = {id:item.id, authorName:item.authorName, publishedAt:item.publishedAt,
    demo:Boolean(item.demo), own, answered:Boolean(attempt && Object.hasOwn(attempt,'pieceId'))};
  if (own) Object.assign(base,{composition:item.composition, stats:item.stats});
  return base;
}

function detail(state,item,actor,attempt,now,showPieces=false) {
  const result = {item:summary(item,actor,attempt)};
  if (!result.item.own && !attempt) return {...result,state:'ready'};
  result.jewels=mountedJewels(state,item.composition);
  if (result.item.own) return {...result,state:'owner'};
  if (result.item.answered) {
    const {pieceId} = attempt;
    const {leadId} = item.composition;
    return {...result,state:'answered',result:{pieceId,leadId,matched:leadId===pieceId}};
  }
  const remainingMs = Math.max(0,Math.min(durationMs,attempt.startedAt+durationMs-now));
  const viewing = remainingMs > 0;
  return {...result,state:viewing?'viewing':'recall',durationMs,remainingMs,canRestart:!attempt.restarted,
    choiceIds:item.composition.pieces.filter(isMounted).map(p=>p.id),
    ...(viewing && showPieces && {pieces:item.composition.pieces})};
}

function versionFrom(body,minimum) {
  if (!Number.isSafeInteger(body.expectedVersion) || body.expectedVersion<minimum) {
    throw statusError(400,'Indica la versión del escaparate que estás editando.');
  }
  return body.expectedVersion;
}

function saveDraft(state,person,actor,body) {
  const expected = versionFrom(body,0);
  const composition = compositionFrom(body.composition,state,actor);
  const version = person.draft?.version ?? 0;
  const same = sameComposition(person.draft?.composition,composition);
  if (version!==expected && !(same && version===expected+1)) {
    throw statusError(409,'Tu escaparate ha cambiado en otra pestaña. Vuelve a abrirlo para cargar los cambios.');
  }
  if (!same) person.draft = {composition,version:version+1};
  return {draft:person.draft};
}

function publish(state,person,actor,body,now) {
  const version = versionFrom(body,1);
  if (typeof body.requestId!=='string' || !uuid.test(body.requestId)) {
    throw statusError(400,'La solicitud de publicación no es válida.');
  }
  const own = state.publications.filter(item=>item.authorId===actor.id);
  if (own.some(item=>item.requestId===body.requestId && item.draftVersion!==version)) {
    throw statusError(409,'Esta solicitud ya se usó para publicar otra versión.');
  }
  let item = own.find(item=>item.draftVersion===version);
  if (!item) {
    if (person.draft?.version!==version) throw statusError(409,'Guarda la versión actual antes de compartir el escaparate.');
    if (!canPublish(person.draft.composition)) throw statusError(400,'Coloca al menos una joya y elige la protagonista antes de publicar.');
    item = {
      id:randomUUID(), authorId:actor.id, authorName:actor.name, publishedAt:new Date(now).toISOString(),
      draftVersion:version, requestId:body.requestId, composition:structuredClone(person.draft.composition), stats:emptyStats()
    };
    state.publications.unshift(item);
  }
  return {id:item.id,item:summary(item,actor),jewels:mountedJewels(state,item.composition)};
}

function participate(state,person,actor,body,now) {
  const item = findPublication(state,body.id);
  if (item.authorId===actor.id) throw statusError(403,'Puedes ensayar tu escaparate desde el editor. La prueba compartida es para tus compañeros.');
  let attempt = person.attempts.find(entry=>entry.id===item.id);
  if (body.action==='start') {
    if (!attempt) {
      attempt = {id:item.id,startedAt:now,restarted:false};
      person.attempts.push(attempt);
    } else if (body.restart===true && !attempt.restarted && !Object.hasOwn(attempt,'pieceId')) {
      attempt.startedAt=now;
      attempt.restarted=true;
    }
    return detail(state,item,actor,attempt,now,true);
  }
  if (body.pieceId!==null && !pieceIds.includes(body.pieceId)) throw statusError(400,'Elige una pieza o indica que no recuerdas ninguna.');
  if (!attempt || now<attempt.startedAt+durationMs) throw statusError(409,'Mira primero el escaparate durante cinco segundos.');
  if (body.pieceId!==null && !item.composition.pieces.some(p=>p.id===body.pieceId && isMounted(p))) {
    throw statusError(400,'Elige una de las joyas de esta vitrina.');
  }
  if (Object.hasOwn(attempt,'pieceId')) {
    if (attempt.pieceId!==body.pieceId) throw statusError(409,'Tu respuesta ya está guardada para este escaparate.');
  } else {
    attempt.pieceId = body.pieceId;
    item.stats.total++;
    if (body.pieceId===null) item.stats.none++;
    else item.stats.counts[body.pieceId]++;
    if (body.pieceId===item.composition.leadId) item.stats.matches++;
  }
  return detail(state,item,actor,attempt,now);
}

function updatePartition(db,partition,apply) {
  return db.updateWithHeader
    ? db.updateWithHeader(section,initialState(),partition,apply)
    : db.update(section,initialState(),apply);
}

function showcaseRequest(request,db=store,clock=Date.now) {
  return campusWebRequest(request,db,async(actor,context)=>{
    if (!actor) throw statusError(401,'Inicia sesión para abrir el escaparate.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a esta actividad.');
    const accountId = actor.id;
    const partition = 'person:'+accountId;
    const query=new URL(request.url).searchParams;
    if (request.method==='GET') {
      if (query.has('image')) {
        const image=query.get('image');
        if (!uuid.test(image)) throw statusError(404,'Esta fotografía no está disponible.');
        return jewelImage(await db.read(section,initialState(),'jewel:'+image),image,actor);
      }
      const state = await db.read(section,initialState(),partition);
      const person = state.people.find(p=>p.id===accountId);
      const attempts = new Map((person?.attempts || []).map(attempt=>[attempt.id,attempt]));
      const id = query.get('id');
      if (id!==null) {
        const item = findPublication(state,id);
        const result = detail(state,item,actor,attempts.get(id),clock());
        return {accountId,...result,shareOrigins:result.item.own ? demoShareOrigins(context.url) : undefined};
      }
      const items = state.publications.map(item=>summary(item,actor,attempts.get(item.id)));
      return {accountId,draft:person?.draft || null,mine:items.filter(i=>i.own),available:items.filter(i=>!i.own),jewels:trayJewels(state,actor),
        shareOrigins:demoShareOrigins(context.url)};
    }
    if (!['PUT','POST'].includes(request.method)) throw statusError(405,'Método no disponible.');
    const upload=request.method==='POST' && query.get('upload')==='1';
    const body = await readCommand(request,upload?uploadBodyLimit:4096);
    if (!body || typeof body!=='object' || Array.isArray(body)) throw statusError(400,'Revisa los datos del escaparate.');
    if (body.accountId!==accountId) throw statusError(403,'La cuenta ha cambiado. Abre de nuevo el escaparate.');
    if (upload) {
      const prepared=await prepareUpload(body,actor);
      const result=await updatePartition(db,'jewel:'+prepared.jewel.id,state=>addUpload(state,prepared));
      return {accountId,...result};
    }
    if (request.method==='POST' && !['publish','start','answer'].includes(body.action)) throw statusError(400,'La acción del escaparate no es válida.');
    const apply = state=>{
      let person = state.people.find(p=>p.id===accountId);
      if (!person) {
        person={id:accountId,draft:null,attempts:[]};
        state.people.push(person);
      }
      if (request.method==='PUT') return saveDraft(state,person,actor,body);
      if (body.action==='publish') return publish(state,person,actor,body,clock());
      return participate(state,person,actor,body,clock());
    };
    // The catalog totals and this observer's private answer commit together.
    // Loading a partition never fetches other participants' drafts or answers.
    const result = await updatePartition(db,partition,apply);
    return {accountId,...result,shareOrigins:body.action==='publish' ? demoShareOrigins(context.url) : undefined};
  });
}

module.exports = {showcaseRequest};
