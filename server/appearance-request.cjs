'use strict';

const {isDeepStrictEqual} = require('node:util');
const {campusWebRequest, readCommand} = require('./campus-web-request.cjs');
const {statusError} = require('./request-origin.cjs');
const {actorPerson, readTraining} = require('./training.cjs');
const {readProcedures} = require('./counter-request.cjs');
const {jpegSource} = require('./jpeg.cjs');
const {store} = require('./store.cjs');
const {defaultPreferences, themes, accents, covers, homeBlocks, shortcutSections, textSizes, spacings} = require('./appearance-options.cjs');

const initialState = () => ({version:0, preferences:defaultPreferences(), customCover:null});

function visualPreferences({theme,accent,textSize,spacing,reduceMotion}) {
  return {theme,accent,textSize,spacing,reduceMotion};
}

function requireStudent(actor) {
  if (!actor) throw statusError(401,'Inicia sesión para personalizar tu cuenta.');
  if (actor.role!=='employee') throw statusError(403,'La apariencia personal corresponde al perfil de alumno.');
}

async function earnedAwards(db,actor,training) {
  const person=actorPerson(await (training || readTraining(db)),actor);
  return new Set((person.career?.awards || []).map(([title])=>title));
}

async function publishedProcedures(db) {
  return (await readProcedures(db)).filter(p=>p.status==='published')
    .map(({id,title})=>({id,title})).sort((a,b)=>a.title.localeCompare(b.title,'es'));
}

function present(actor,state,awards,procedures,includePhoto) {
  const procedureIds=new Set(procedures.map(p=>p.id));
  const prefs=state.preferences;
  return {accountId:actor.id,version:state.version,...(includePhoto && {customCover:state.customCover}),procedures,preferences:{
    ...prefs,
    shortcuts:prefs.shortcuts.filter(s=>s.type!=='procedure' || procedureIds.has(s.id)),
    featuredBadges:prefs.featuredBadges.filter(id=>awards.has(id)),
    favoriteBadge:awards.has(prefs.favoriteBadge) ? prefs.favoriteBadge : null
  }};
}

async function readHomeAppearance(db,actor,known=null,{training,deferCustom=false}={}) {
  requireStudent(actor);
  const section='student-appearance:'+actor.id;
  // The display partition omits the separate photo record.
  let state=await db.read(section,initialState(),'display');
  if (state.preferences.cover==='custom') {
    if (deferCustom) {
      const {cover,coverPosition}=state.preferences;
      return {accountId:actor.id,version:state.version,preferences:{cover,coverPosition},partial:true};
    }
    if (known!==String(state.version) && !state.customCover) state=await db.read(section,initialState());
  }
  const prefs=state.preferences, shortcuts=new Set(prefs.shortcuts.filter(s=>s.type==='procedure').map(s=>s.id));
  const [awards,procedures]=await Promise.all([
    prefs.favoriteBadge || prefs.featuredBadges.length ? earnedAwards(db,actor,training) : new Set(),
    shortcuts.size ? publishedProcedures(db) : []
  ]);
  if (prefs.cover!=='custom') state={...state,customCover:null};
  return present(actor,state,awards,procedures.filter(p=>shortcuts.has(p.id)),known!==String(state.version));
}

function choose(value, options, label) {
  if (!options.includes(value)) throw statusError(400,'Revisa el valor de '+label+'.');
  return value;
}

function uniqueList(list, limit, allowed, message) {
  if (!Array.isArray(list) || list.length>limit || new Set(list).size!==list.length || list.some(item=>!allowed.has(item))) {
    throw statusError(400,message);
  }
  return [...list];
}

function preferencesFrom(input, awards, procedures) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw statusError(400,'Envía las preferencias de tu cuenta.');
  const {coverPosition, reduceMotion} = input;
  if (!Number.isInteger(coverPosition) || coverPosition<0 || coverPosition>100) throw statusError(400,'Elige un encuadre entre 0 y 100.');
  if (typeof reduceMotion!=='boolean') throw statusError(400,'Revisa los efectos de movimiento.');
  const homeOrder = uniqueList(input.homeOrder,homeBlocks.length,new Set(homeBlocks),'Revisa los bloques de Inicio.');
  if (homeOrder.length!==homeBlocks.length) throw statusError(400,'Incluye los seis bloques de Inicio.');

  if (!Array.isArray(input.shortcuts) || input.shortcuts.length>3) throw statusError(400,'Elige hasta tres accesos rápidos.');
  const seen = new Set();
  const shortcuts = input.shortcuts.map(item=>{
    if (!item || (item.type!=='section' && item.type!=='procedure')) throw statusError(400,'Revisa tus accesos rápidos.');
    const available = item.type==='section' ? shortcutSections.includes(item.id) : procedures.has(item.id);
    if (!available) throw statusError(400,'Ese acceso rápido ya no está disponible.');
    const key = item.type+':'+item.id;
    if (seen.has(key)) throw statusError(400,'Elige accesos rápidos distintos.');
    seen.add(key);
    return {type:item.type, id:item.id};
  });
  const featuredBadges = uniqueList(input.featuredBadges,3,awards,'Elige hasta tres insignias conseguidas.');
  if (input.favoriteBadge!==null && !awards.has(input.favoriteBadge)) throw statusError(400,'Selecciona una de tus insignias conseguidas.');
  return {
    theme:choose(input.theme,themes,'tema'), accent:choose(input.accent,accents,'color'),
    cover:choose(input.cover,covers,'portada'), coverPosition,
    homeOrder, shortcuts, featuredBadges, favoriteBadge:input.favoriteBadge,
    textSize:choose(input.textSize,textSizes,'tamaño de letra'), spacing:choose(input.spacing,spacings,'espaciado'), reduceMotion
  };
}

async function appearanceRequest(request, campusStore=store) {
  return campusWebRequest(request,campusStore,async actor=>{
    requireStudent(actor);
    if (!['GET','PUT'].includes(request.method)) throw statusError(405,'Método no disponible.');
    const writing = request.method==='PUT';
    const body = writing ? await readCommand(request,720000) : null;
    if (writing && body?.accountId!==actor.id) throw statusError(403,'Tu cuenta ha cambiado. Vuelve a abrir Apariencia.');
    if (writing && (!Number.isSafeInteger(body.expectedVersion) || body.expectedVersion<0)) throw statusError(400,'Recarga tu apariencia antes de guardar.');
    const section = 'student-appearance:'+actor.id;
    const query = new URL(request.url).searchParams;
    const readSettings = () => campusStore.read(section,initialState(),'display');
    const readAll = () => campusStore.read(section,initialState());
    if (!writing) {
      const view=query.get('view'), known=query.get('knownCover');
      if (query.get('display')==='1' || view==='header') {
        const state=await readSettings();
        if (query.get('display')==='1') return {accountId:actor.id,version:state.version,preferences:visualPreferences(state.preferences)};
        const {cover,coverPosition,favoriteBadge}=state.preferences;
        return {accountId:actor.id,version:state.version,preferences:{...visualPreferences(state.preferences),cover,coverPosition,
          favoriteBadge:favoriteBadge && (await earnedAwards(campusStore,actor)).has(favoriteBadge) ? favoriteBadge : null}};
      }
      if (view==='home') return readHomeAppearance(campusStore,actor,known);
      async function editableState() {
        if (known!==null && /^\d+$/.test(known)) {
          const state=await readSettings();
          if (known===String(state.version)) return state;
        }
        return readAll();
      }
      const [state,awards,procedures]=await Promise.all([editableState(),earnedAwards(campusStore,actor),publishedProcedures(campusStore)]);
      return present(actor,state,awards,procedures,known!==String(state.version));
    }
    const [awards,procedures]=await Promise.all([earnedAwards(campusStore,actor),publishedProcedures(campusStore)]);
    const procedureIds = new Set(procedures.map(p=>p.id));
    const reset = body.reset===true;
    const preferences = reset ? defaultPreferences() : preferencesFrom(body.preferences,awards,procedureIds);
    let photo;
    if (reset || body.customCover===null) photo=null;
    else if (body.customCover!==undefined) {
      photo=jpegSource(body.customCover,{maxLength:700000,maxWidth:1600,maxHeight:1000});
      if (!photo) throw statusError(400,'Elige una imagen de portada válida.');
    }
    return campusStore.update(section,initialState(),state=>{
      const customCover = photo===undefined ? state.customCover : photo;
      if (preferences.cover==='custom' && !customCover) throw statusError(400,'Elige una foto para tu portada personal.');
      const same = state.customCover===customCover && isDeepStrictEqual(state.preferences,preferences);
      if (state.version!==body.expectedVersion && !(same && state.version===body.expectedVersion+1)) {
        throw statusError(409,'Tu apariencia ha cambiado en otra sesión. Recárgala antes de guardar.');
      }
      if (!same) {
        state.preferences=preferences;
        state.customCover=customCover;
        state.version+=1;
      }
      return present(actor,state,awards,procedures,true);
    });
  });
}

module.exports = {appearanceRequest,readHomeAppearance};
