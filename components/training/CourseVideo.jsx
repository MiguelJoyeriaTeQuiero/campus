"use client";

import {useEffect,useRef,useState} from "react";
import {Icon} from "./ui";
import {newPlaybackSession,savePlayback,videoTime} from "./course-progress";

export function CourseVideo({video,href,title,courseId,materialId,accountId,checkpoint,tracking=false,progressLoading=false,from=null,selected=false}) {
  const card=useRef(null), player=useRef(null);
  const session=useRef(null), pendingSeek=useRef(null), mounted=useRef(false), opened=useRef(null);
  const [visible,setVisible]=useState(false), [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false), [duration,setDuration]=useState(0);
  const [saveError,setSaveError]=useState("");
  const external=video.provider==="youtube";
  const position=from ?? (checkpoint && !checkpoint.completed ? checkpoint.seconds : 0);
  useEffect(()=>{
    const element=player.current;
    if (!selected) {opened.current=null;return;}
    const target=String(from ?? "saved");
    if (!element || progressLoading || opened.current===target) return;
    opened.current=target;
    element.controls=true;
    setVisible(true);setPlaying(true);
    if (element.readyState>=1 && Number.isFinite(element.duration)) {
      element.currentTime=Math.min(position,Math.max(0,element.duration-.05));
    } else pendingSeek.current=position;
  },[selected,from,progressLoading,position]);

  function record(element,force=false) {
    const active=session.current;
    if (!active || !element || pendingSeek.current!==null || element.seeking || !Number.isFinite(element.duration) || !element.duration) return;
    const completed=element.ended, seconds=completed?element.duration:element.currentTime;
    if (!Number.isFinite(seconds)) return;
    const now=Date.now();
    if (!force && now-active.lastWrite<8000) return;
    if (active.lastSeconds===seconds && active.completed===completed) return;
    active.lastSeconds=seconds;active.completed=completed;active.lastWrite=now;
    const sequence=++active.sequence;
    const payload={courseId,materialId,accountId,seconds,duration:element.duration,completed,
      sessionId:active.sessionId,startedAt:active.startedAt,sequence};
    if (materialId==="@principal") payload.sourceHref=href;
    savePlayback(payload).then(()=>{
      if (mounted.current && session.current===active && active.sequence===sequence) setSaveError("");
    }).catch(()=>{
      if (session.current!==active || active.sequence!==sequence) return;
      active.lastSeconds=null;
      if (mounted.current) setSaveError("No se pudo guardar el punto de reproducción.");
    });
  }
  useEffect(()=>{
    mounted.current=true;
    const element=player.current;
    const flush=()=>record(element,true);
    const hide=()=>{if (document.visibilityState==="hidden") flush();};
    window.addEventListener("pagehide",flush);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      mounted.current=false;
      flush();
      window.removeEventListener("pagehide",flush);
      document.removeEventListener("visibilitychange",hide);
    };
  },[courseId,materialId,accountId,href]);
  useEffect(()=>{
    if (external) return;
    if (!window.IntersectionObserver) {setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) {setVisible(true);observer.disconnect();}
    },{rootMargin:"160px"});
    observer.observe(card.current);
    return ()=>observer.disconnect();
  },[external]);

  function preview(event) {
    const element=event.currentTarget;
    if (Number.isFinite(element.duration) && element.duration>0) {
      setDuration(element.duration);
      if (pendingSeek.current!==null) {
        element.currentTime=Math.min(pendingSeek.current,Math.max(0,element.duration-.05));
        pendingSeek.current=null;
      } else if (!element.controls) element.currentTime=Math.min(1,element.duration/4);
    }
  }
  function play() {
    const element=player.current;
    if (!element) return;
    if (!visible) {element.src=href;setVisible(true);}
    if (element.readyState>=1) element.currentTime=Math.min(position,Math.max(0,element.duration-.05));
    else pendingSeek.current=position;
    element.controls=true;
    element.muted=false;
    setPlaying(true);
    element.tabIndex=0;
    element.focus();
    element.play().catch(()=>{if(element.error)setFailed(true);});
  }
  const expanded=playing && !failed;
  const label=external?"Ver en YouTube":failed?"Abrir vídeo":from!==null?"Ver desde "+videoTime(from):
    position>0?"Continuar desde "+videoTime(position):checkpoint?.completed?"Volver a ver":"Reproducir vídeo";
  let externalHref=href;
  if (external && from!==null) {
    const youtube=new URL(href);
    youtube.searchParams.set(youtube.pathname.startsWith("/embed/")?"start":"t",String(Math.floor(from)));
    externalHref=youtube.href;
  }
  return <div ref={card} className={"mg-video"+(expanded?" is-playing":"")}>
    <div className="mg-video-frame">
      {external ? !failed && <img src={video.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/> :
        !failed && <video ref={player} src={visible?href:undefined} playsInline muted={!playing} preload="metadata" controls={playing}
          aria-label={title} tabIndex={playing?0:-1} onLoadedMetadata={preview} onError={()=>setFailed(true)}
          onPlay={()=>{if (tracking) session.current={...newPlaybackSession(),lastWrite:Date.now(),lastSeconds:null};}}
          onTimeUpdate={e=>record(e.currentTarget)} onSeeked={e=>record(e.currentTarget,true)}
          onPause={e=>record(e.currentTarget,true)} onEnded={e=>record(e.currentTarget,true)}/>}
      {!expanded && <span className="mg-video-play"><Icon name="play" size={18}/></span>}
      {!expanded && duration>0 && <span className="mg-video-duration">{videoTime(duration)}</span>}
    </div>
    <div className="mg-video-caption"><b>{title}</b>{!expanded && <small>{label}</small>}</div>
    {!expanded && (external || failed ?
      <a className="mg-video-open" href={externalHref} target="_blank" rel="noreferrer" aria-label={label+" · "+title}/> :
      <button className="mg-video-open" type="button" onClick={play} disabled={progressLoading} aria-label={label+" · "+title}/>)}
    {saveError && <div className="mg-progress-error" role="status">{saveError} <button type="button" className="tx-link" onClick={()=>record(player.current,true)}>Reintentar</button></div>}
  </div>;
}
