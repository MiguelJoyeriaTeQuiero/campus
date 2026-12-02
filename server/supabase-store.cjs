'use strict';

const {setTimeout: pause} = require('node:timers/promises');
const {encode,decode,differences} = require('./campus-records.cjs');

function space() {
  if (process.env.TQ_DEMO !== '1') return 'campus';
  return process.env.TQ_DEMO_DATA === 'prototipo' ? 'prototipo' : 'anterior';
}
function unavailable(message) {
  return Object.assign(new Error(message), {status:503,statusCode:503});
}

let pool;
const argumentsByFunction = {
  tq_read:['p_space','p_section','p_room'],
  tq_commit:['p_space','p_section','p_room','p_revision','p_votes','p_changes','p_removed'],
  tq_vote:['p_space','p_section','p_revision','p_answer'],
  tq_actor:['p_space','p_section','p_token'],
  tq_import:['p_space','p_fingerprint','p_sections']
};
async function rpc(name, args) {
  if (!Object.hasOwn(argumentsByFunction,name)) throw Error('Operación de almacenamiento desconocida.');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (url || secret || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    if (!url || !secret) throw unavailable('Configura la URL de Supabase y la clave secreta del servidor en .env.local.');
    if (secret.startsWith('sb_publishable_') || secret === process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      throw unavailable('El servidor del campus tiene configurada una clave pública en SUPABASE_SECRET_KEY. Informática debe sustituirla por la clave privada del proyecto.');
    }
    const endpoint = new URL('/rest/v1/rpc/' + name,url);
    if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname))) {
      throw unavailable('La conexión con Supabase requiere HTTPS.');
    }
    let response;
    try {
      response = await fetch(endpoint,{method:'POST', cache:'no-store', redirect:'error',
        signal:AbortSignal.timeout(20000),headers:{apikey:secret,'Content-Type':'application/json'},
        body:JSON.stringify(args)});
    } catch { throw unavailable('No se pudo contactar con el proyecto de Supabase.'); }
    if (!response.ok) {
      const detail = await response.json().catch(()=>({}));
      if (response.status === 401) {
        throw Object.assign(unavailable('Supabase ha rechazado la clave del servidor del campus. Revisa SUPABASE_SECRET_KEY en el servidor.'), {code:'TQ_SUPABASE_KEY_REJECTED'});
      }
      if (detail.code === 'PGRST202') throw unavailable('Aplica la migración de almacenamiento del campus en Supabase.');
      if (detail.code === 'P0001' && name === 'tq_import') throw unavailable('El destino de la importación contiene datos. La operación se ha cancelado.');
      throw unavailable('Supabase ha rechazado la operación del campus (HTTP ' + response.status + ').');
    }
    return response.json();
  }
  if (!process.env.DATABASE_URL) throw unavailable('Configura Supabase en .env.local para abrir el campus.');
  pool ??= new (require('pg').Pool)({connectionString:process.env.DATABASE_URL,max:6,connectionTimeoutMillis:6000});
  const values = argumentsByFunction[name].map(key => {
    const val=args[key];
    return val && typeof val==='object' ? JSON.stringify(val) : val;
  });
  const placeholders = values.map((_,i) => '$' + (i+1)).join(',');
  const res = await pool.query('select public.' + name + '(' + placeholders + ') as result',values);
  return res.rows[0].result;
}

function createStore(call = rpc, selectedSpace = space) {
  function inputs(section) { return {p_space:selectedSpace(),p_section:section}; }
  const fetchState = (section,room) => call('tq_read',{...inputs(section),p_room:room});
  async function read(section,initial,room=null) {
    const saved=await fetchState(section,room);
    return saved ? decode(saved.rows) : structuredClone(initial);
  }
  async function update(section,initial,transform,room=null,answer=false,includeHeader=false) {
    for (let attempt=0;attempt<14;attempt++) {
      const saved = await fetchState(section,room);
      const before = saved?.rows ?? [];
      const state = saved ? decode(before) : structuredClone(initial);
      const result = transform(state);
      if (result && typeof result.then === 'function') throw Error('La transformación de datos debe ser síncrona.');
      const {changes,removed} = differences(before,encode(section,state),room);
      const base = {...inputs(section),p_revision:saved?.revision ?? 0};
      // Vote order is assigned on read. Concurrent inserts can share a display position.
      if (answer && saved && changes.length===1 && changes[0].kind==='answers' && !removed.length) {
        const decision=await call('tq_vote',{...base,p_answer:changes[0]});
        if (decision==='accepted') return result;
        if (decision==='duplicate') return {accepted:true,duplicate:true};
        if (decision==='conflict' || decision==='closed') {
          throw Object.assign(new Error(decision==='closed'?'El tiempo de respuesta ha terminado.':'Tu respuesta ya está registrada.'),{status:409});
        }
      } else {
        // A catalog edit changes its header and one asset partition together.
        // The global revision check still catches concurrent changes to either.
        const ok=await call('tq_commit',{...base,p_room:includeHeader?null:room,p_votes:saved?.votes ?? 0,p_changes:changes,p_removed:removed});
        if (ok) return result;
      }
      await pause(Math.min(150,4*(attempt+1)**2) * (0.5+Math.random()));
    }
    throw unavailable('La operación coincide con otros cambios. Vuelve a intentarlo.');
  }
  return {read,update,
    updateWithHeader:(section,initial,room,transform)=>update(section,initial,transform,room,false,true),
    readActor:(section,token)=>call('tq_actor',{...inputs(section),p_token:token}),
    readRoom:(section,initial,room)=>read(section,initial,room),
    updateRoom:(section,initial,room,transform,answer)=>update(section,initial,transform,room,answer)
  };
}
module.exports = {createStore,rpc,space};
