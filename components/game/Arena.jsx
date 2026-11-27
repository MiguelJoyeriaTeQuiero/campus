'use client';

import {useCallback, useEffect, useRef, useState, useTransition} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {openGame} from './launch';
import './arena.css';
import {api, rehearsalApi, recoverSeat, Header, Icon, letters, Loading, Note, Shape} from './shared';

function useRoom(sessionId,host,userId,rehearsalRoute) {
  const [room,setRoom]=useState(null),[failure,setFailure]=useState(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[offline,setOffline]=useState(false);
  const token=useRef(null), revision=useRef(0), locked=useRef(false), offset=useRef(0), last=useRef(0), active=useRef(true);
  const requestRoom=rehearsalRoute ? rehearsalApi : api;
  const roomPath=(rehearsalRoute ? '' : 'game/sessions/')+encodeURIComponent(sessionId);
  const apply=useCallback(s=>{if(!active.current||s.serverTime<last.current)return;last.current=s.serverTime;offset.current=s.serverTime-Date.now();setRoom(s);setOffline(false);},[]);
  useEffect(()=>{
    let timer;active.current=true;
    const ac=new AbortController();
    token.current=null;
    const poll=async()=>{
      const seq=revision.current;
      let again=true;
      try{
        if (!host && !token.current) {
          const player=await recoverSeat(sessionId,userId);
          if(ac.signal.aborted) return;
          token.current=player.token;
        }
        const s=await requestRoom(roomPath,{token:token.current,signal:ac.signal});
        if(!ac.signal.aborted&&seq===revision.current&&!locked.current){apply(s);setFailure(null);if(s.phase==='podium')again=false;}
      }catch(e){
        if(ac.signal.aborted)return;
        if([400,401,403,404,409,410].includes(e.status)){setFailure(e.message);again=false;}else{setOffline(true);}
      }finally{if(again&&!ac.signal.aborted)timer=setTimeout(poll,850);}
    };
    poll();return ()=>{active.current=false;ac.abort();clearTimeout(timer);};
  },[sessionId,host,userId,requestRoom,roomPath,apply]);
  const act=async(action,data={})=>{
    if(locked.current)return;locked.current=true;revision.current+=1;setBusy(true);setErr('');
    try{
      const response=await requestRoom(roomPath+'/'+action,{method:'POST',data,token:token.current});
      if(response.phase)apply(response);else apply(await requestRoom(roomPath,{token:token.current}));
    }catch(e){if(active.current)setErr(e.message);}finally{locked.current=false;if(active.current)setBusy(false);}
  };
  return {room,failure,err,busy,offline,act,offset};
}
function useRemaining(room,offset) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{if(room?.phase!=='question')return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),110);return ()=>clearInterval(timer);},[room?.phase,room?.questionIndex]);
  return room?.phase==='question'?Math.max(0,Math.min(room.question.seconds,Math.ceil((room.deadline-now-offset.current)/1000))):0;
}
function useSounds(phase,remaining) {
  const [on,setOn]=useState(false),ctx=useRef(null);
  function tone(hz,length=.14,delay=0,volume=.055) {
    const audio=ctx.current;if(!audio||audio.state!=='running')return;
    const start=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.02);gain.gain.exponentialRampToValueAtTime(.001,start+length);
    osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+length+.02);
  }
  async function toggle() {
    if(on){setOn(false);return;}const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
    try{if(!ctx.current)ctx.current=new Context();await ctx.current.resume();tone(523,.14);setOn(true);}catch{setOn(false);}
  }
  useEffect(()=>{if(!on)return;const notes={question:[392,523],reveal:[392,494,587],ranking:[523,659],podium:[392,494,587,784]}[phase];notes?.forEach((hz,i)=>tone(hz,.23,i*.12));},[phase,on]);
  useEffect(()=>{if(on&&phase==='question'&&remaining>0&&remaining<=3)tone(remaining===1?784:659,.09);},[remaining,on,phase]);
  useEffect(()=>()=>{ctx.current?.close()?.catch(()=>{});},[]);
  return {on,toggle};
}
function Lobby({s,host,onStartTeam,onRehearse,busy,offline,opening}) {
  if(!host) return <section className="g-player-wait g-card">
    <div className="g-signal-orbit"><Icon name="signal" size={30}/></div>
    <p className="g-kicker">Sala de espera</p>
    <h1>Dentro, <em>{s.me.name}.</em></h1>
    <p>La primera pregunta aparecerá aquí cuando Personas inicie la partida.</p>
    <div className="g-wait-meta"><span>{s.title}</span><strong><Icon name="people" size={17}/>{s.playerCount} <span>{s.playerCount===1?'persona':'personas'}</span></strong></div>
  </section>;

  return <>
    <section className="g-project-banner">
      <div className="g-lobby-intro">
        <p className="g-kicker"><i className="g-live-dot"/> {s.playerCount ? 'Sala de espera' : 'Esperando al primer participante'}</p>
        <h1>{s.title}</h1>
        <p id="g-lobby-requirement" role="status">
          {s.playerCount>0
            ? 'Ya puedes empezar. Las inscripciones se cerrarán al abrir la primera pregunta.'
            : s.invitedCount===0
              ? 'Esta sala se abrió sin empleados para invitar.'
              : 'La partida de equipo necesita al menos un participante. El equipo puede entrar desde sus invitaciones del campus.'}
        </p>
        <div className="g-lobby-actions">
          {s.playerCount>0&&<button type="button" className="g-btn" disabled={busy||offline||opening} onClick={onStartTeam}>Empezar partida <Icon name="arrow"/></button>}
          <button type="button" className={'g-btn'+(s.playerCount>0?' g-ghost':'')} onClick={onRehearse} disabled={busy||opening}>
            <Icon name="play" size={16}/>{opening?'Abriendo ensayo…':'Probar en solitario'}
          </button>
        </div>
        <small className="g-solo-caption">El ensayo abre una copia privada. Puedes volver a esta sala cuando quieras.</small>
      </div>
      {s.invitedCount != null && <div className="g-room-delivery">
        <dl>
          <div><dt>Invitaciones enviadas</dt><dd>{s.invitedCount.toLocaleString('es-ES')}</dd></div>
          <div><dt>En la sala</dt><dd aria-live="polite" aria-atomic="true">{s.playerCount.toLocaleString('es-ES')}</dd></div>
        </dl>
      </div>}
    </section>
    <section className="g-card g-lobby-people" aria-labelledby="g-lobby-title">
      <div className="g-section-head"><h2 id="g-lobby-title">Participantes</h2>{s.invitedCount == null && <span className="g-tag" aria-live="polite" aria-atomic="true"><Icon name="people" size={16}/>{s.playerCount} {s.playerCount===1?'persona':'personas'}</span>}</div>
      {s.players.length?<ul className="g-name-cloud">{s.players.map((p,i)=><li key={p.id}><i className={'g-color-'+i%4}><Shape index={i}/></i>{p.name}</li>)}</ul>:<p>Todavía no se ha unido nadie.</p>}
    </section>
  </>;
}

function Ranking({s,podium}) {
  const list=s.ranking||[];
  return <div className={'g-scores'+(podium?' g-is-podium':'')}>
    <div className="g-result-head">
      <span className="g-medal"><Icon name={podium?'award':'chart'} size={26}/></span>
      <p className="g-kicker">{podium?'Partida finalizada':'Después de esta ronda'}</p>
      <h1>{podium?'El podio':'Clasificación'}</h1><p>{s.title}</p>
    </div>
    {podium&&list.length>0&&<div className="g-podium" aria-label="Primeros puestos">
      {list.slice(0,3).map((p,i)=><div className={'g-place g-place-'+(i+1)} key={p.id}>
        <span className="g-place-rank">{p.rank}º</span><b>{p.name}</b><strong>{p.score.toLocaleString('es-ES')} <small>pts</small></strong>
      </div>)}
    </div>}
    {s.me&&<div className="g-my-rank"><span>Tu posición <strong>{s.me.rank}º</strong></span><b>{s.me.score.toLocaleString('es-ES')} puntos</b></div>}
    {list.length ? <ol className="g-card g-leader-list" aria-label="Clasificación completa">{list.map(p=><li className={s.me?.id===p.id?'g-your-row':''} key={p.id}>
      <span className="g-rank-number">{p.rank}</span><strong>{p.name}</strong><span>{p.score.toLocaleString('es-ES')} <small>pts</small></span>
    </li>)}</ol> : <p className="g-leader-empty">Esta partida terminó sin participantes.</p>}
    {podium&&s.results?.length>0&&<details className="g-card g-report"><summary>Resultados por pregunta</summary>
      {s.results.map((r,i)=><div key={r.questionId}><p className="g-kicker">Pregunta {i+1}</p><h3>{r.text}</h3>
        <strong>{r.correctCount} de {r.playerCount} acertaron</strong>
        <small>{r.answeredCount} {r.answeredCount===1?'respuesta':'respuestas'}{r.averageResponseMs!=null&&' · Media de '+(r.averageResponseMs/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' s'}</small>
      </div>)}
    </details>}
  </div>;
}

function Question({s,host,remaining,busy,answer}) {
  const q=s.question,revealed=s.phase==='reveal',voted=s.me?.answered;
  const result=s.me&&revealed?(s.me.optionIndex==null?'Tiempo agotado':s.me.optionIndex===q.correctIndex?'¡Respuesta correcta!':'Esta vez no ha sido'):null;
  return <section className={'g-question-stage'+(!host?' g-handset':'')}>
    <div className="g-round-stats">
      <strong>Pregunta {s.questionIndex+1} <span>de {s.questionCount}</span></strong>
      <span>{host?<><Icon name="people" size={17}/> {s.answeredCount} de {s.playerCount} respuestas</>:s.me.name}</span>
    </div>
    <div className="g-stage-question">
      <div><p className="g-kicker">{revealed?'Respuesta de la ronda':'Responde en directo'}</p><h1>{q.text}</h1></div>
      {!revealed&&<div role="timer" aria-label={remaining+' segundos'} className={'g-timer'+(remaining<=5?' g-last-seconds':'')}><strong>{remaining}</strong><small>s</small></div>}
      <div className="g-time-track" aria-hidden="true"><i style={{width:(revealed?100:remaining/q.seconds*100)+'%'}}/></div>
    </div>
    {voted&&!revealed&&!host?<div className="g-card g-submitted" role="status">
      <span className="g-signal-orbit"><Icon name="check" size={27}/></span><h2>Respuesta enviada</h2>
      <p>Has elegido {letters[s.me.optionIndex]} · {q.options[s.me.optionIndex]}</p><small>Tu puntuación aparecerá al cerrar la ronda.</small>
    </div>:<>
      {result&&<div className={'g-feedback '+(s.me.optionIndex===q.correctIndex?'g-hit':'')} role="status"><strong>{result}</strong><span>+{s.me.earned||0} puntos</span></div>}
      <div className="g-answer-grid">{q.options.map((option,i)=>{
        const correct=revealed&&q.correctIndex===i;
        const cn='g-option g-color-'+i+(revealed&&!correct?' g-dim':'')+(correct?' g-correct':'');
        const body=<>
          <span className="g-option-shape" aria-hidden="true"><Shape index={i}/><small>{letters[i]}</small></span>
          <span className="g-option-text"><small>{letters[i]}</small><strong>{option}</strong></span>
          {correct&&<span className="g-correct-label"><Icon name="check" size={16}/> Correcta</span>}
          {revealed&&host&&<span className="g-votes">{s.counts[i]} <small>{s.counts[i]===1?'voto':'votos'}</small></span>}
        </>;
        return !host&&!revealed?<button type="button" className={cn} key={i} disabled={busy||remaining<=0} onClick={()=>answer(i)} aria-label={'Respuesta '+letters[i]+': '+option}>{body}</button>:<div className={cn} key={i}>{body}</div>;
      })}</div>
      {revealed&&q.explanation&&<div className="g-explanation"><Icon name="book"/><p>{q.explanation}</p></div>}
    </>}
  </section>;
}
export default function Arena({sessionId,host,userId,rehearsalRoute=false}){
  const router=useRouter();
  const {room:s,failure,err,busy,offline,act,offset}=useRoom(sessionId,host,userId,rehearsalRoute);
  const remaining=useRemaining(s,offset);
  const phase=s?.phase, rehearsal=host&&s?.mode==='rehearsal', canAnswer=Boolean(s?.me)&&(!host||rehearsal);
  const sounds=useSounds(phase,remaining);
  const [endPrompt,setEndPrompt]=useState(false),[full,setFull]=useState(false),[fullAvailable,setFullAvailable]=useState(false);
  const [opening,setOpening]=useState(false),[openError,setOpenError]=useState('');
  const openingRef=useRef(false);
  const [navigating,startTransition]=useTransition();

  useEffect(()=>{
    setFullAvailable(!!document.documentElement.requestFullscreen);
    const sync=()=>setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  async function fullscreen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}
  }
  async function openRehearsal(){
    if(openingRef.current||navigating||busy||!host||rehearsal||!['lobby','podium'].includes(phase))return;
    openingRef.current=true;setOpening(true);setOpenError('');
    try {
      const game=await openGame({userId,sourceSessionId:sessionId,rehearsal:true});
      startTransition(()=>router.push('/directo/ensayar/'+encodeURIComponent(game.id)));
    } catch(e) { setOpenError(e instanceof TypeError ? 'No se pudo conectar con el campus. Pulsa «Probar en solitario» para reintentar.' : e.message); }
    finally { openingRef.current=false;setOpening(false); }
  }
  const advance=()=>act('advance',{fromPhase:s.phase,questionIndex:s.questionIndex});
  const answer=i=>{
    if(canAnswer&&phase==='question'&&!s.me.answered&&remaining>0&&!offline)act('answer',{questionId:s.question.id,optionIndex:i});
  };
  useEffect(()=>{
    if(!canAnswer||phase!=='question'||s.me.answered||endPrompt)return;
    const fn=e=>{
      if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented)return;
      const index=['1','2','3','4'].indexOf(e.key);
      if(index>=0&&index<s.question.options.length)answer(index);
    };
    window.addEventListener('keydown',fn);return ()=>window.removeEventListener('keydown',fn);
  });

  const returnHref=rehearsal&&s.sourceSessionId?'/directo/presentar/'+encodeURIComponent(s.sourceSessionId):'/directo';
  const returnLabel=rehearsal&&s.sourceSessionId?'Volver a la sala de equipo':host?'Volver a la biblioteca':'Volver a mis invitaciones';
  const actions={question:'Cerrar pregunta',reveal:'Ver clasificación',ranking:s?.questionIndex===s?.questionCount-1?'Mostrar podio':'Siguiente pregunta'};
  const hasAdvance=Boolean(actions[phase])&&!(rehearsal&&phase==='question');
  return <div className="g-live-room"><Header home="/directo">{!host && phase!=='podium' && !failure && <Link href="/directo" className="g-text-link">Mis invitaciones</Link>}{host&&<>
    <button onClick={sounds.toggle} aria-pressed={sounds.on} className="g-icon-btn" aria-label={sounds.on?'Desactivar sonido':'Activar sonido'} title={sounds.on?'Desactivar sonido':'Activar sonido'}><Icon name={sounds.on?'sound':'mute'}/></button>
    {fullAvailable&&<button onClick={fullscreen} className="g-icon-btn g-fullscreen" aria-label={full?'Salir de pantalla completa':'Pantalla completa'} title="Pantalla completa"><Icon name="full"/></button>}
    </>}</Header>
    <main className={'g-container g-arena'+(host?' g-host':' g-player')}>
      {failure?<div className="g-card g-pad"><Note>{failure}</Note><Link href={returnHref} className="g-btn g-ghost">{returnLabel}</Link></div>:<>
        {offline&&<div className="g-network-status" role="status">Recuperando la conexión con la sala.</div>}
        <Note>{err||openError}</Note>
        {rehearsal&&<div className="g-rehearsal-bar"><div><strong>Ensayo privado</strong><span>Solo tú participas y respondes.</span></div>{phase!=='podium'&&<Link href={returnHref} className="g-text-link"><Icon name="back" size={15}/>{returnLabel}</Link>}</div>}
        {!s?<Loading text="Conectando con la sala."/>
          :phase==='lobby'?<Lobby s={s} host={host} onStartTeam={advance} onRehearse={openRehearsal} busy={busy} offline={offline} opening={opening||navigating}/>
          :['question','reveal'].includes(phase)?<Question s={s} host={host&&!rehearsal} remaining={remaining} busy={busy||offline} answer={answer}/>
          :<Ranking s={s} podium={phase==='podium'}/>}
        {host&&s&&phase!=='podium'&&<div className="g-host-controls">
          {endPrompt?<><span>{rehearsal?'¿Terminar el ensayo y ver el podio?':'¿Terminar la partida y mostrar el podio?'}</span>
            <button className="g-btn g-ghost" onClick={()=>setEndPrompt(false)}>Seguir jugando</button>
            <button className="g-btn" disabled={busy||offline} onClick={()=>{setEndPrompt(false);act('finish')}}>{rehearsal?'Finalizar ensayo':'Finalizar partida'}</button></>
          :<><button className="g-link-btn" disabled={opening||navigating} onClick={()=>setEndPrompt(true)}>{rehearsal?'Terminar ensayo':'Terminar partida'}</button>
            {hasAdvance&&<button className="g-btn g-advance" disabled={busy||offline} onClick={advance}>{actions[phase]} <Icon name="arrow"/></button>}</>}
        </div>}
        {phase==='podium'&&<div className="g-actions g-center-actions">
          {host&&!rehearsal&&<button type="button" className="g-btn" onClick={openRehearsal} disabled={busy||opening||navigating}>
            <Icon name="play" size={16}/>{opening||navigating?'Abriendo ensayo…':'Probar en solitario'}
          </button>}
          <Link className={'g-btn'+(host&&!rehearsal?' g-ghost':'')} href={returnHref}>{returnLabel}<Icon name="arrow"/></Link>
        </div>}
      </>}
    </main>
  </div>;
}
