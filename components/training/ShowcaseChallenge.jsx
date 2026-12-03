"use client";

import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {ShowcaseStage} from "./ShowcaseStage";
import {isMounted,jewelForPoint,SHOWCASE_PIECES} from "./showcase-pieces";
import {readShowcase,showroom} from "./showcase-api";
import {Button,ErrorBox,Icon} from "./ui";

const duration=5000;
const mountedIds=points=>points.filter(isMounted).map(point=>point.id);
const roomImage="/materiales/escaparate/fondo.webp";

async function preloadPieces(layout,jewels) {
  const assets=SHOWCASE_PIECES.flatMap(piece=>{
    const point=layout?.find(entry=>entry.id===piece.id);
    if (!point) return [piece.src,piece.emptySrc];
    const mounted=jewelForPoint(point,jewels);
    if (!mounted) return [piece.emptySrc];
    return point.jewelId ? [piece.emptySrc,mounted.src] : [piece.src];
  });
  const decode=src=>new Promise((resolve,reject)=>{
    const img=new Image();
    const fail=()=>reject(Error("No pudimos cargar las fotos. Comprueba la conexión e inténtalo otra vez."));
    img.onerror=fail;
    img.onload=()=>{if(img.decode) img.decode().then(resolve,fail); else resolve();};
    img.src=src;
  });
  // The shared layout is revealed only when the timer starts. Warm both
  // variants; the stage checks the four images actually used in that layout.
  await Promise.all([decode(roomImage),layout ? Promise.all(assets.map(decode)) : Promise.allSettled(assets.map(decode))]);
}

function TimedView({pieces,jewels,milliseconds,onEnd,onInterrupt}) {
  const dialog=useRef(null), [ready,setReady]=useState(false), [visible,setVisible]=useState(false);
  const done=useRef(false);
  const imagesReady=useCallback(()=>setReady(true),[]);
  const finish=useCallback(interrupted=>{
    if(done.current)return;
    done.current=true;
    if(interrupted) onInterrupt(); else onEnd();
  },[onInterrupt,onEnd]);
  useEffect(()=>{
    const node=dialog.current;
    if(!node.open)node.showModal();
    node.focus({preventScroll:true});
    const onVisibility=()=>{if(document.hidden)finish(true);};
    document.addEventListener("visibilitychange",onVisibility);
    onVisibility();
    return ()=>{document.removeEventListener("visibilitychange",onVisibility);if(node.open)node.close();};
  },[finish]);
  useEffect(()=>{
    if(!ready || done.current)return;
    let first=0,second=0,timer=0;
    first=requestAnimationFrame(()=>{
      if(document.hidden){finish(true);return;}
      setVisible(true);
      second=requestAnimationFrame(()=>{timer=window.setTimeout(()=>finish(document.hidden),milliseconds);});
    });
    return ()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);clearTimeout(timer);};
  },[ready,milliseconds,finish]);
  return <dialog ref={dialog} tabIndex={-1} className="sc-theatre" aria-label="Observa la vitrina" onCancel={e=>{e.preventDefault();finish(true);}}>
    <div className="sc-theatre-picture" style={{visibility:visible?"visible":"hidden"}} aria-hidden={!visible}>
      <ShowcaseStage pieces={pieces} jewels={jewels} readOnly onReady={imagesReady} onError={()=>finish(true)}/>
    </div>
    {!visible && <span className="sc-theatre-loading" role="status">Preparando la vitrina…</span>}
    <button className="sc-theatre-escape" onClick={()=>finish(true)}>Interrumpir la prueba</button>
  </dialog>;
}

export function ShowcaseChallenge({initial,practice,jewels:trayJewels=[],accountId,onExit,onAnswered}) {
  const demo=Boolean(practice),id=initial?.item.id;
  const marker="tq-showcase-view:"+accountId+":"+id;
  function record(value){if(!demo)try{sessionStorage.setItem(marker,value);}catch{}}
  function interruptedBefore(){try{return ["open","interrupted"].includes(sessionStorage.getItem(marker));}catch{return false;}}
  const [phase,setPhase]=useState(()=>{
    if(initial?.state==="answered")return "complete";
    if(initial?.state==="viewing" || (initial?.state==="recall" && interruptedBefore()))return "interrupted";
    if(initial?.state==="recall")return "recall";
    return "intro";
  });
  const [canRestart,setCanRestart]=useState(Boolean(demo || initial?.canRestart));
  const [pieces,setPieces]=useState(null), [milliseconds,setMilliseconds]=useState(duration);
  const [choiceIds,setChoiceIds]=useState(()=>practice?mountedIds(practice.pieces):initial?.choiceIds);
  const [publishedJewels,setPublishedJewels]=useState(initial?.jewels || []);
  const jewels=demo?trayJewels:publishedJewels;
  // Answers are keyed by stand across versions of the activity. The photo and
  // label belong to the particular item on that stand in this publication.
  function displayedJewel(standId) {
    const layout=practice?.pieces || pieces;
    if (layout) return jewelForPoint(layout.find(point=>point.id===standId),jewels);
    return jewels.find(jewel=>jewel.standId===standId) || SHOWCASE_PIECES.find(stand=>stand.id===standId);
  }
  const [recallOpens,setRecallOpens]=useState(()=>Date.now()+(initial?.remainingMs||0)), [waiting,setWaiting]=useState(false);
  const [choice,setChoice]=useState(undefined), [result,setResult]=useState(initial?.result);
  const [error,setError]=useState(""), [sending,setSending]=useState(false);
  const lock=useRef(false), life=useRef(true), autoStarted=useRef(false), beginRef=useRef(null), heading=useRef(null);
  useEffect(()=>{life.current=true;return()=>{life.current=false;};},[]);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[phase]);
  useEffect(()=>{
    if(phase!=="recall")return;
    const gap=recallOpens-Date.now();setWaiting(gap>0);
    if(gap>0){const timer=setTimeout(()=>setWaiting(false),gap);return ()=>clearTimeout(timer);}
  },[phase,recallOpens]);
  const end=useCallback(()=>{record("seen");setPhase("recall");},[marker,demo]);
  const interrupt=useCallback(()=>{record("interrupted");setPhase("interrupted");},[marker,demo]);
  async function begin(restart=false) {
    if(lock.current)return;
    const previous=phase;
    lock.current=true;setPhase("opening");setError("");
    let lostVisibility=document.hidden;
    const onVisibility=()=>{if(document.hidden)lostVisibility=true;};
    document.addEventListener("visibilitychange",onVisibility);
    try {
      await preloadPieces(practice?.pieces,jewels);
      if(!life.current)return;
      if(lostVisibility){setPhase(previous);return;}
      const state=demo ? {state:"viewing",pieces:practice.pieces,remainingMs:duration,canRestart:true} :
        await readShowcase(accountId,{method:"POST",body:{action:"start",id,...(restart && {restart:true})}});
      if(!life.current)return;
      setCanRestart(Boolean(state.canRestart));
      if(state.jewels)setPublishedJewels(state.jewels);
      if(state.choiceIds || state.pieces)setChoiceIds(state.choiceIds ?? mountedIds(state.pieces));
      if(state.state==="answered"){setResult(state.result);setPhase("complete");return;}
      if(state.state==="recall"){end();return;}
      if(state.state!=="viewing" || !state.pieces?.length)throw Error("La vitrina aún no está preparada para la prueba.");
      const remaining=Math.max(1,Math.min(duration,state.remainingMs ?? duration));
      setPieces(state.pieces);setMilliseconds(remaining);setRecallOpens(demo?0:Date.now()+remaining);
      if(lostVisibility){interrupt();return;}
      record("open");setPhase("exposure");
    }catch(reason){if(life.current){setError(reason.message);setPhase(previous);}}
    finally{document.removeEventListener("visibilitychange",onVisibility);lock.current=false;}
  }
  beginRef.current=begin;
  useEffect(()=>{
    if(demo && !autoStarted.current){autoStarted.current=true;beginRef.current();}
  },[demo]);
  async function answer() {
    if(lock.current || choice===undefined || waiting)return;
    lock.current=true;setSending(true);setError("");
    try {
      const response=demo ? {result:{pieceId:choice,leadId:practice.leadId,matched:choice===practice.leadId}} :
        await readShowcase(accountId,{method:"POST",body:{action:"answer",id,pieceId:choice}});
      if(!life.current)return;
      if(response.jewels)setPublishedJewels(response.jewels);
      setResult(response.result);record("answered");setPhase("complete");onAnswered?.();
    }catch(reason){
      if(!life.current)return;
      if(!demo && reason.status===409){
        const fresh=await readShowcase(accountId,{id}).catch(()=>null);
        if(!life.current)return;
        if(fresh?.state==="answered"){setPublishedJewels(fresh.jewels || []);setResult(fresh.result);setPhase("complete");onAnswered?.();return;}
      }
      setError(reason.message);
    }finally{lock.current=false;if(life.current)setSending(false);}
  }
  const finishButton=demo ? <Button variant="light" onClick={onExit}>Volver al editor</Button> :
    <Link href={showroom} className="tx-button light">Volver a mi vitrina</Link>;
  if(phase==="exposure")return <TimedView pieces={pieces} jewels={jewels} milliseconds={milliseconds} onEnd={end} onInterrupt={interrupt}/>;
  const finished=phase==="complete",asking=phase==="recall",interrupted=phase==="interrupted";
  return <section className="sc-study" aria-label={demo?"Ensayo privado":"Prueba de escaparate"}>
    <div className="sc-study-hero">
      <div className="sc-study-copy">
        <span className="sc-caption">{demo?"Ensayo privado":"El escaparate de cinco segundos"}</span>
        <h1 ref={heading} tabIndex={-1}>{finished?"Tu primera impresión":asking?"¿Qué pieza recuerdas primero?":interrupted?"La prueba se ha interrumpido":phase==="opening"?"Preparando la vitrina…":"Cinco segundos en la vitrina"}</h1>
        <p>{finished?(demo?"Esta respuesta pertenece a tu ensayo privado.":"Tu respuesta ya forma parte del resultado de esta vitrina."):
          asking?"Elige la primera joya que recuerdes al cerrar el escaparate.":
          interrupted?"La vitrina se ha ocultado al salir de la prueba.":
          phase==="opening"?"El tiempo empieza cuando la imagen está lista.":
          "Mira la composición durante cinco segundos. Después podrás elegir qué joya recuerdas primero."}</p>
        {(phase==="intro" || interrupted) && <p className="sc-rotate-hint">Gira el móvil para ver la vitrina más grande.</p>}
        {(phase==="intro" || interrupted) && <div className="sc-study-actions">
          {!interrupted && <Button icon="play" onClick={()=>begin()}>Empezar los 5 segundos</Button>}
          {interrupted && canRestart && <Button icon="play" onClick={()=>begin(true)}>Volver a ver la vitrina</Button>}
          {interrupted && <Button variant="light" onClick={end}>Pasar a la respuesta</Button>}
        </div>}
      </div>
      {(phase==="intro" || phase==="opening" || interrupted) && <div className="sc-clock-face" aria-hidden="true">5<span>s</span></div>}
    </div>
    <ErrorBox message={error}/>
    {asking && <div className="sc-response">
      <div className="sc-recall-choices" role="group" aria-label="La pieza que recuerdas">
        {(choiceIds || []).map(standId=>{
          const jewel=displayedJewel(standId);
          if(!jewel)return null;
          return <button type="button" key={standId} disabled={sending} aria-pressed={choice===standId} onClick={()=>setChoice(standId)}>
            <span className="sc-choice-thumb"><img src={jewel.thumb || jewel.src} alt=""/></span><strong>{jewel.label}</strong>
          </button>;
        })}
      </div>
      <div className="sc-recall-actions"><button type="button" className="sc-none" disabled={sending} aria-pressed={choice===null} onClick={()=>setChoice(null)}>No recuerdo ninguna</button>
        <Button disabled={choice===undefined || sending || waiting} onClick={answer}>{sending?"Enviando…":"Enviar respuesta"}</Button></div>
      {waiting && <p className="sc-wait" role="status">Podrás enviar la respuesta cuando terminen los cinco segundos.</p>}
    </div>}
    {finished && result && <div className="sc-outcome">
      <div><small>La pieza que recuerdas</small><strong>{displayedJewel(result.pieceId)?.label || "Ninguna"}</strong></div>
      <div><small>La protagonista elegida</small><strong>{displayedJewel(result.leadId)?.label || "Ninguna"}</strong></div>
      <p><Icon name={result.matched?"check":"info"} size={18}/>{result.matched?"La protagonista fue la primera pieza que recordaste.":
        result.pieceId===null?"Has indicado que no recuerdas ninguna pieza.":"Has recordado primero otra pieza."}</p>
    </div>}
    {phase!=="opening" && <div className="sc-study-back">{finishButton}</div>}
  </section>;
}
