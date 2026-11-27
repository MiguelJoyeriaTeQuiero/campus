'use client';

import Link from 'next/link';

const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6', back: 'M20 12H5m6-6-6 6 6 6',
  play: 'm8 5 11 7-11 7z', plus: 'M12 5v14M5 12h14', x:'M6 6l12 12M18 6 6 18',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',
  people: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm2-3a4 4 0 0 1 0 7m2 4a3 3 0 0 1 3 3v2',
  layers:'m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5m-18 5 9 5 9-5',
  edit:'m15 5 4 4m-15 11 5-1 11-11a3 3 0 0 0-4-4L5 15z',
  chart:'M4 3v18h17M8 17v-5m5 5V7m5 10v-8',
  award:'m8 14-2 8 6-3 6 3-2-8M19 9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  check:'m4 12 5 5L20 6', sound:'m4 9 5 0 5-5v16l-5-5H4Zm13-2c3 2 3 8 0 10m3-13c5 4 5 12 0 16',
  mute:'m3 9 5 0 5-5v16l-5-5H3Zm14 0 5 6m0-6-5 6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  link:'m10 13 4-4m-1-3 2-2a4 4 0 0 1 6 6l-3 3a4 4 0 0 1-5 0m-2 5-2 2a4 4 0 0 1-6-6l3-3a4 4 0 0 1 5 0',
  signal:'M4 9a12 12 0 0 1 16 0M7 12a8 8 0 0 1 10 0m-7 3a4 4 0 0 1 4 0m-2 3v.01',
  book:'M12 7v14m0-14c-3-3-7-3-10-2v14c3-1 7-1 10 2 3-3 7-3 10-2V5c-3-1-7-1-10 2Z',
  trash:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  up:'M12 20V5m-6 6 6-6 6 6', down:'M12 4v15m-6-6 6 6 6-6',
  copy:'M9 8h12v13H9zM6 16H3V3h12v2', flag:'M5 21V3c5-3 9 4 15 0v12c-6 4-10-3-15 0',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
};
export function Icon({ name, size=18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] || paths.arrow}/></svg>;
}
export function Shape({index}) {
  return <svg className="g-shape" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">{[
    <path key="t" d="M12 2.5 23 21H1z"/>,
    <path key="d" d="m12 1 11 11-11 11L1 12z"/>,
    <circle key="c" cx="12" cy="12" r="10"/>,
    <rect key="s" x="2.5" y="2.5" width="19" height="19" rx="2"/>
  ][index % 4]}</svg>;
}
export const letters = ['A','B','C','D'];
export class ApiError extends Error {
  constructor(message, status){ super(message);this.status=status; }
}
export function api(path, options) {
  return requestJson('/api/'+path, options);
}
export function rehearsalApi(path, options) {
  return requestJson('/directo/ensayos/api'+(path ? '/'+path : ''), options);
}
async function requestJson(url, { method='GET', data, token, signal }={}) {
  const response = await fetch(url, {method, credentials:'same-origin', cache:'no-store',signal,headers:{
    ...(data === undefined ? {} : {'Content-Type':'application/json'}),
    ...(token ? {'x-player-token':token} : {})
  }, ...(data === undefined ? {} : {body:JSON.stringify(data)}) });
  const json = await response.json().catch(()=>null);
  const rehearsal = url.startsWith('/directo/ensayos/api');
  if (!response.ok || json === null) {
    if (response.status === 401 && (rehearsal || url.startsWith('/api/game/'))) {
      let signedOut = !token;
      if (token) {
        const session = await fetch('/api/auth/me', { credentials:'same-origin', cache:'no-store', signal });
        if (session.ok) signedOut = !(await session.json()).user;
      }
      if (signedOut) {
        const destination = window.location.pathname + window.location.search;
        window.location.replace('/acceso?next=' + encodeURIComponent(destination));
      }
    }
    const msg=json?.message||json?.error;
    const fallback = rehearsal ? 'El ensayo no está disponible. Vuelve a intentarlo.' : 'No se ha podido completar la operación.';
    throw new ApiError(typeof msg==='string'?msg:fallback,response.status);
  }
  return json;
}
const seats = new Map();
const recoveries = new Map();
const seatKey = (sessionId, accountId) => 'tq-directo-player-' + encodeURIComponent(accountId) + '-' + sessionId;

function getPlayer(sessionId, accountId) {
  const key = seatKey(sessionId, accountId);
  try { return JSON.parse(localStorage.getItem(key) || 'null') || seats.get(key); }
  catch { return seats.get(key); }
}

function keepPlayer(sessionId, accountId, player) {
  const key = seatKey(sessionId, accountId);
  seats.set(key, player);
  try { localStorage.setItem(key, JSON.stringify(player)); } catch {}
}

export function recoverSeat(sessionId, accountId) {
  const key = seatKey(sessionId, accountId);
  if (!recoveries.has(key)) {
    const recover = async () => {
      const stored = getPlayer(sessionId, accountId);
      if (stored?.token) {
        try {
          await api('game/sessions/' + sessionId, { token: stored.token });
          return stored;
        } catch (error) {
          if (error.status !== 401) throw error;
        }
      }
      const player = await api('game/sessions/' + sessionId + '/join', { method:'POST', data:{} });
      keepPlayer(sessionId, accountId, player);
      return player;
    };
    recoveries.set(key, recover().finally(() => recoveries.delete(key)));
  }
  return recoveries.get(key);
}

export function Header({ children, home='/directo', onHome, inverse=false, campus=false }){
  return <header className={'g-header'+(inverse?' g-inverse':'')}><div className="g-header-in">
    <Link href={home} onClick={onHome?e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();onHome();}:undefined} className="g-brand" aria-label="TQ en directo, inicio"><img src={inverse?'/marca/logo-blanco.svg':'/marca/logo.svg'} width="170" height="33" alt="Te Quiero"/></Link>
    <span className="g-wordmark">En directo</span>
    <div className="g-head-right">{children}{campus&&<Link href="/campus" className="g-text-link"><Icon name="back" size={16}/> Campus</Link>}</div>
  </div></header>;
}
export function Note({children}){return children?<div className="g-error" role="alert">{children}</div>:null;}
export function Loading({text='Cargando…'}){return <div className="g-loader" role="status"><span/>{text}</div>;}
export function BoardArt() {
  return <div className="g-sculpture" aria-hidden="true">
    {[0,1,2,3].map(i=><div key={i} className={'g-sculpt g-sculpt-'+i}><i/><b/></div>)}
  </div>;
}
export function duration(seconds){const s=Number(seconds)||0;return s<60?s+' s':(s%60===0?s/60+' min':Math.floor(s/60)+' min '+s%60+' s');}
export function phaseLabel(phase){return ({lobby:'Sala de espera',question:'Pregunta abierta',reveal:'Resultados de ronda',ranking:'Clasificación',podium:'Finalizada'})[phase]||phase;}

