'use strict';

const { randomBytes, createHash, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const empty = { ready: false, accounts: {}, sessions: {}, attempts: {} };
const life = 8 * 60 * 60 * 1000;
const demo = () => process.env.TQ_DEMO === '1';
const namespace = () => demo() ? 'auth-demo-v1' : 'auth-v1';
const cookieName = () => demo() ? 'tq_session_demo' : 'tq_session';
const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const digest = value => createHash('sha256').update(value).digest('hex');
const error = (status, message) => Object.assign(new Error(message), { status, statusCode: status });
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = pass => typeof pass === 'string' && pass.length >= 12 && pass.length <= 128;
const publicUser = ({id,name,email,role}) => ({id,name,email,role});
const profiles = [
  {id:'admin',name:'Personas y Cultura',email:'personas@tequiero.demo',role:'admin'},
  {id:'celia',name:'Celia Ortega',email:'celia@tequiero.demo',role:'employee'},
  {id:'marta',name:'Marta',email:'marta@tequiero.demo',role:'employee'},
  {id:'sara',name:'Sara Medina',email:'sara@tequiero.demo',role:'employee'}
];
async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}
async function matches(password, stored) {
  const [salt, hex] = (stored || ('0'.repeat(32) + ':' + '0'.repeat(128))).split(':');
  const attempt = await derive(password, salt, 64);
  return timingSafeEqual(attempt, Buffer.from(hex,'hex')) && Boolean(stored);
}
async function initialAccounts() {
  let accounts = profiles;
  if (!demo()) {
    const email = normalize(process.env.TQ_ADMIN_EMAIL);
    if (!validEmail(email) || !validPassword(process.env.TQ_ADMIN_PASSWORD))
      throw error(503, 'Falta configurar el acceso inicial de Personas en el servidor.');
    accounts = [{id:'admin',name:'Personas y Cultura',email,role:'admin',hash:await hashPassword(process.env.TQ_ADMIN_PASSWORD)}];
  }
  return accounts;
}

async function loginAccount(store,email,stamp,keys,passwordLogin) {
  function select(state) {
    if (passwordLogin) {
      for (const [k,v] of Object.entries(state.attempts)) if (v.end<=stamp) delete state.attempts[k];
      if (keys.some((k,i)=>(state.attempts[k]?.count || 0)>=(i===0?12:120))) throw error(429,'Demasiados intentos. Vuelve a probar en unos minutos.');
      for (const k of keys) {
        state.attempts[k] ||= {count:0,end:stamp+600000};
        state.attempts[k].count++;
      }
    }
    return state.accounts[email];
  }
  if (passwordLogin) {
    // The attempt and the credentials being checked come from the same committed revision.
    const needsSetup = new Error('El campus aún no ha inicializado el acceso.');
    try {
      return await store.update(namespace(),empty,state=>{
        if (!state.ready) throw needsSetup;
        return select(state);
      });
    } catch (problem) {
      if (problem!==needsSetup) throw problem;
    }
  } else {
    const state=await store.read(namespace(),empty);
    if (state.ready) return select(state);
  }
  const accounts=await initialAccounts();
  return store.update(namespace(),empty,state=>{
    if (!state.ready) {
      for (const account of accounts) state.accounts[account.email]={...account};
      state.ready=true;
    }
    return select(state);
  });
}
function sessionKey(request) {
  const match = (request.headers.get('cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName()+'='));
  if (!match) return null;
  const token = match.slice(cookieName().length+1);
  return /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
}
function cookie(token, expired=false) {
  const secure = process.env.TQ_COOKIE_SECURE === '1' || (process.env.NODE_ENV === 'production' && !demo() && process.env.TQ_COOKIE_SECURE !== '0');
  return cookieName()+'='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(expired?0:life/1000)+(secure?'; Secure':'');
}
function currentProfile(account, person) {
  if (account?.role==='admin') return account;
  if (account?.role!=='employee' || !person?.active || person.id!==account.id ||
      person.email!==account.email || normalize(person.email)!==account.email) return null;
  return {...account,name:person.name,department:person.department};
}
function findEmployee(account, store) {
  return account?.role==='employee' ? require('./training.cjs').findTrainingPerson(store,account.email) : null;
}
async function lookupSession(store,key) {
  if (typeof store.readActor==='function') return store.readActor(namespace(),key);
  const state = await store.read(namespace(), empty);
  const session=state.sessions[key];
  if (!session || session.until<=Date.now()) return null;
  const account=state.accounts[session.email];
  return {session,account,person:await findEmployee(account,store)};
}
async function getActor(request, store) {
  const key = sessionKey(request);
  if (!key) return null;
  const match=await lookupSession(store,key);
  const current=match?.session;
  if (!current || !(current.until>Date.now())) return null;
  const account=currentProfile(match.account,match.person);
  if (!account || current.email!==account.email || (current.accountId!=null && current.accountId!==account.id)) return null;
  // In demo mode one-click and older sessions are local to the presentation PC.
  if (demo() && !local(request) && (process.env.TQ_LAN !== '1' || current.method !== 'password' || account.role !== 'employee')) return null;
  return publicUser(account);
}
function sourceIP(request) { return String(request.remoteAddress || '').replace(/^::ffff:/,''); }
function local(request) { const ip=sourceIP(request); return ip==='::1'||/^127\.\d+\.\d+\.\d+$/.test(ip); }
async function handleAuth({method,parts,body={},store,request}) {
  const action=parts.join('/');
  if (method==='GET' && action==='me') {
    return {data:{user:await getActor(request,store),demo:demo() && local(request)}};
  }
  if (method !== 'POST') throw error(405,'Método no permitido.');
  if (action==='logout') {
    const key=sessionKey(request);
    if (key && typeof body.pushEndpoint === 'string') {
      try {
        const actor = await getActor(request, store);
        if (actor?.role === 'employee') {
          await require('./web-push.cjs').handlePush({method:'DELETE',parts:['subscription'],
            body:{endpoint:body.pushEndpoint},actor,store});
        }
      } catch { /* Un fallo al desvincular este navegador no impide revocar la sesión. */ }
    }
    if(key)await store.update(namespace(),empty,state=>{delete state.sessions[key];});
    return {data:{user:null},cookie:cookie('',true)};
  }
  if (action==='provision') {
    const actor=await getActor(request,store);
    if(actor?.role!=='admin')throw error(403,'Necesitas acceso de Personas.');
    const email=normalize(body.email);
    if(!validEmail(email)||!validPassword(body.password))throw error(400,'Introduce un correo válido y una contraseña entre 12 y 128 caracteres.');
    const person=await require('./training.cjs').findTrainingPerson(store,email);
    if(!person||person.active===false)throw error(404,'Crea primero una ficha activa con ese correo.');
    const hash=await hashPassword(body.password);
    await store.update(namespace(),empty,state=>{
      if(state.accounts[email]?.role==='admin'||person.id==='admin')throw error(409,'El correo está reservado para administración.');
      for(const [key,acc] of Object.entries(state.accounts)) {
        if(acc.id===person.id && key!==email && acc.role==='employee')delete state.accounts[key];
      }
      state.accounts[email]={id:person.id,name:person.name,email,role:'employee',hash};
      for(const [id,s] of Object.entries(state.sessions))if(s.email===email || s.accountId===person.id)delete state.sessions[id];
    });
    return {data:{ok:true}};
  }
  if(!['login','demo'].includes(action))throw error(404,'Operación no disponible.');
  const remoteDemo = demo() && !local(request);
  if(remoteDemo && (action==='demo' || process.env.TQ_LAN!=='1'))throw error(403,'Abre el campus con tu correo y contraseña desde la red habilitada por Personas.');
  if(action==='demo' && !demo())throw error(404,'Operación no disponible.');
  const email= action==='demo' ? profiles.find(p=>p.id===body.profile)?.email : normalize(body.email);
  if(!email || !validEmail(email))throw error(400,'Indica un perfil o correo válido.');
  if(action==='login' && (typeof body.password!=='string'||body.password.length>128))throw error(401,'Credenciales incorrectas.');
  const stamp=Date.now();
  const keys=[digest('login:'+email),digest('ip:'+sourceIP(request))];
  const account=await loginAccount(store,email,stamp,keys,action==='login');
  if(action==='login' && !await matches(body.password,account?.hash))throw error(401,'Credenciales incorrectas.');
  if(remoteDemo && account?.role!=='employee')throw error(401,'Credenciales incorrectas.');
  if (!currentProfile(account,await findEmployee(account,store)))throw error(401,'El acceso está desactivado.');
  const token=randomBytes(32).toString('hex'), old=sessionKey(request);
  await store.update(namespace(),empty,current=>{
    const latest=current.accounts[email];
    if(!latest || latest.id!==account.id || latest.role!==account.role || latest.hash!==account.hash)throw error(401,'Vuelve a iniciar sesión.');
    if(old)delete current.sessions[old];
    for(const [key,s] of Object.entries(current.sessions))if(s.until<=stamp)delete current.sessions[key];
    current.sessions[digest(token)]={email,accountId:account.id,method:action==='login'?'password':'demo',until:stamp+life};
    delete current.attempts[keys[0]];
  });
  return {data:{user:publicUser(account)},cookie:cookie(token)};
}
module.exports={handleAuth,getActor,sessionKey};

