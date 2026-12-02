"use client";

import {useEffect,useRef,useState} from "react";
import {Icon} from "./ui";

function durationLabel(seconds) {
  const total=Math.floor(seconds);
  return Math.floor(total/60)+":"+String(total%60).padStart(2,"0");
}

export function CourseVideo({video,href,title}) {
  const card=useRef(null), player=useRef(null);
  const [visible,setVisible]=useState(false), [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false), [duration,setDuration]=useState(0);
  const external=video.provider==="youtube";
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
      if (!element.controls) element.currentTime=Math.min(1,element.duration/4);
    }
  }
  function play() {
    const element=player.current;
    if (!element) return;
    if (!visible) {element.src=href;setVisible(true);}
    if (element.readyState>=1) element.currentTime=0;
    element.controls=true;
    element.muted=false;
    setPlaying(true);
    element.tabIndex=0;
    element.focus();
    element.play().catch(()=>{if(element.error)setFailed(true);});
  }
  const expanded=playing && !failed;
  const label=external?"Ver en YouTube":failed?"Abrir vídeo":"Reproducir vídeo";
  return <div ref={card} className={"mg-video"+(expanded?" is-playing":"")}>
    <div className="mg-video-frame">
      {external ? !failed && <img src={video.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/> :
        !failed && <video ref={player} src={visible?href:undefined} playsInline muted={!playing} preload="metadata" controls={playing}
          aria-label={title} tabIndex={playing?0:-1} onLoadedMetadata={preview} onError={()=>setFailed(true)}/>}
      {!expanded && <span className="mg-video-play"><Icon name="play" size={18}/></span>}
      {!expanded && duration>0 && <span className="mg-video-duration">{durationLabel(duration)}</span>}
    </div>
    <div className="mg-video-caption"><b>{title}</b>{!expanded && <small>{label}</small>}</div>
    {!expanded && (external || failed ?
      <a className="mg-video-open" href={href} target="_blank" rel="noreferrer" aria-label={label+" · "+title}/> :
      <button className="mg-video-open" type="button" onClick={play} aria-label={label+" · "+title}/>)}
  </div>;
}
