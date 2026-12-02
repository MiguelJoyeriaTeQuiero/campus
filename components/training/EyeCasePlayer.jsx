"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {EyeInspectionCanvas} from "./EyeInspectionCanvas";
import {Button,ErrorBox,Icon} from "./ui";

const sampleMedia="/materiales/ojo-de-joyera/";

function WorkshopAudio({url,text}) {
  const [voice,setVoice]=useState(null), [playing,setPlaying]=useState(false), [error,setError]=useState("");
  const active=useRef(null);
  useEffect(()=>{
    if (url || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    const synth=window.speechSynthesis;
    function findVoice() {
      const voices=synth.getVoices();
      setVoice(voices.find(v=>v.lang.toLowerCase()==="es-es") || voices.find(v=>/^es\b/i.test(v.lang)) || null);
    }
    findVoice();
    synth.addEventListener("voiceschanged",findVoice);
    return ()=>{
      synth.removeEventListener("voiceschanged",findVoice);
      if (active.current) {active.current=null;synth.cancel();}
    };
  },[url]);
  function speak() {
    if (playing) {active.current=null;window.speechSynthesis.cancel();setPlaying(false);return;}
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang=voice.lang;utterance.voice=voice;
    active.current=utterance;setPlaying(true);setError("");
    utterance.onend=()=>{if (active.current===utterance) {active.current=null;setPlaying(false);}};
    utterance.onerror=()=>{if (active.current===utterance) {active.current=null;setPlaying(false);setError("La lectura no está disponible en este dispositivo.");}};
    window.speechSynthesis.speak(utterance);
  }
  if (url) {
    const label=url.startsWith(sampleMedia)?"Narración de muestra · Voz sintética":"Grabación del taller";
    return <div className="eye-audio"><small>{label}</small>
      <audio controls preload="metadata" src={url} aria-label={label} onError={()=>setError("No se pudo cargar la grabación. Puedes leer la explicación en esta ficha.")}/>
      <ErrorBox message={error}/>
    </div>;
  }
  if (!voice || !text) return null;
  return <div className="eye-audio"><small>Lectura automática</small>
    <Button variant="light" onClick={speak} icon={playing?"close":"play"}>{playing?"Detener lectura":"Escuchar la explicación"}</Button><ErrorBox message={error}/>
  </div>;
}

function ViewPicker({views,current,choose,busy}) {
  if (views.length<2) return null;
  return <div className="eye-angles" role="group" aria-label="Vistas de la pieza">
    {views.map((view,i)=><button type="button" key={i} aria-pressed={i===current} disabled={busy} onClick={()=>choose(i)}>
      {view.label}
    </button>)}
  </div>;
}

export function EyeCasePlayer({item,admin,accountId,submit,badgeEarned,retryLoad}) {
  const existing=admin ? null : item.feedback;
  const [feedback,setFeedback]=useState(existing || null), [mark,setMark]=useState(existing?.mark || null);
  const [index,setIndex]=useState(admin?item.target?.viewIndex ?? 0 : existing?.target.viewIndex ?? 0);
  const [seen,setSeen]=useState([0]), [sending,setSending]=useState(false);
  const [failure,setFailure]=useState(null), [justEarned,setJustEarned]=useState(false);
  const pending=useRef(null), lock=useRef(false), resultHeading=useRef(null);
  const target=admin ? item.target : feedback?.target;
  const view=item.views[index];
  const readOnly=Boolean(admin || feedback);
  const needsView=item.requireSecondView && seen.length<2;
  function choose(i) {
    if (lock.current) return;
    setIndex(i);setSeen(current=>current.includes(i)?current:[...current,i]);
  }
  function place(point) {
    if (lock.current || readOnly) return;
    setFailure(null);pending.current=null;setMark({...point,viewIndex:index});
  }
  async function confirm() {
    if (!mark || readOnly || needsView || lock.current) return;
    lock.current=true;setSending(true);setFailure(null);
    try {
      // Reusing the command lets a learner safely retry after a lost response.
      pending.current ??= {accountId,caseId:item.id,caseVersion:item.version,attemptId:newRequestId(),...mark,seenViews:[...seen]};
      const result=await submit(pending.current);
      setFeedback(result.feedback);setIndex(result.feedback.target.viewIndex);setMark(result.feedback.mark);
      setJustEarned(result.badgeEarned && !badgeEarned);
      requestAnimationFrame(()=>resultHeading.current?.focus({preventScroll:true}));
    } catch (reason) {setFailure(reason);}
    finally {lock.current=false;setSending(false);}
  }
  function startAgain() {
    pending.current=null;setMark(null);setSeen([0]);setIndex(0);setFeedback(null);setFailure(null);setJustEarned(false);
  }
  if (!view) return <ErrorBox message="Esta ficha necesita una vista de la pieza."/>;
  return <div className="eye-inspection-grid">
    <section className="eye-workbench">
      <ViewPicker views={item.views} current={index} choose={choose} busy={sending}/>
      <EyeInspectionCanvas key={index} src={view.src} label={view.alt || view.label} onPoint={place} readOnly={readOnly}
        point={mark?.viewIndex===index ? mark : null} target={target?.viewIndex===index ? target : null}/>
      {view.src.startsWith(sampleMedia) && <small className="eye-photo-credit">Imagen de muestra generada</small>}
    </section>
    <section className="eye-observation" aria-label={readOnly?"Observación del taller":"Tu observación"}>
      {readOnly ? <>
        <span className="eye-observation-icon"><Icon name={feedback?.correct?"check":"search"} size={22}/></span>
        <h2 tabIndex={-1} ref={resultHeading}>{admin?"Zona de referencia":feedback.correct?"Has localizado el detalle":"Compara tu observación"}</h2>
        <p className="eye-explanation">{admin?item.explanation:feedback.explanation}</p>
        {feedback && feedback.mark.viewIndex!==feedback.target.viewIndex && <div className="eye-cross-views">
          <button type="button" className="tx-link" onClick={()=>choose(feedback.mark.viewIndex)}>Ver mi marca · {item.views[feedback.mark.viewIndex].label}</button>
          <button type="button" className="tx-link" onClick={()=>choose(feedback.target.viewIndex)}>Ver zona del taller · {item.views[feedback.target.viewIndex].label}</button>
        </div>}
        <WorkshopAudio url={admin?item.audioUrl:feedback.audioUrl} text={admin?item.explanation:feedback.explanation}/>
        {!admin && <div className="eye-result-actions">
          {justEarned && <Link className="eye-earned" href="/campus/expediente"><Icon name="award"/>Has conseguido Ojo de joyera. Ver mi expediente <Icon name="arrow" size={15}/></Link>}
          <Button variant="light" onClick={startAgain}>Volver a examinar</Button>
          <Link className="tx-link" href="/campus/ojo-de-joyera">Ver las piezas <Icon name="arrow" size={15}/></Link>
        </div>}
      </> : <>
        <span className="eye-observation-icon"><Icon name="search" size={22}/></span>
        <h2>Tu observación</h2>
        <p>Señala el punto de la pieza que revisarías. Después podrás ver la zona que ha marcado el taller.</p>
        {needsView && <div className="eye-second-view"><p>Para resolver este caso, examina la pieza desde otro ángulo.</p>
          <Button variant="light" icon="layers" onClick={()=>choose(1)}>Pedir otra vista</Button>
        </div>}
        {mark && <p className="eye-mark-state" role="status"><Icon name="check" size={15}/>Marca en {item.views[mark.viewIndex].label}</p>}
        <ErrorBox message={failure?.message}/>
        {failure && [403,404,409].includes(failure.status) ? <Button variant="light" onClick={retryLoad}>Reabrir la pieza</Button> :
          <Button disabled={!mark || needsView || sending} onClick={confirm}>{sending?"Guardando observación…":"Confirmar mi marca"}</Button>}
      </>}
    </section>
  </div>;
}
