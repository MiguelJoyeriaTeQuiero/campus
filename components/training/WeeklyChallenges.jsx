"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useCallback,useEffect,useRef,useState} from "react";
import {ChallengeEditor} from "./ChallengeEditor";
import {Button,Empty,ErrorBox,Icon,Intro,txHref,useAction} from "./ui";
import {materialAnchor} from "./course-progress";
import "./weekly-challenges.css";

const endpoint="/campus/retos/api";
const dateFormat=new Intl.DateTimeFormat("es-ES",{day:"numeric",month:"short",year:"numeric",timeZone:"Atlantic/Canary"});
const dateLabel=day=>dateFormat.format(new Date(day+"T12:00:00Z"));
const routeFor=id=>txHref("retos/"+encodeURIComponent(id));
const statusNames={scheduled:"Programado",open:"Abierto",closed:"Cerrado"};

async function request(method="GET",body,signal) {
  const response=await fetch(endpoint,{method,signal,credentials:"same-origin",cache:"no-store",
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  const data=await response.json().catch(()=>null);
  if (!response.ok || !data) throw Object.assign(Error(data?.message || "No se pudo acceder al reto."),{status:response.status});
  return data;
}

function badge(challenge,admin) {
  if (!admin && challenge.completed) return "Completado";
  if (!admin && challenge.status==="open" && challenge.answeredCount>0) return "En curso";
  return statusNames[challenge.status];
}

function ChallengeList({challenges,admin}) {
  if (!challenges.length) return <Empty title={admin?"Aún no has publicado retos":"Aún no tienes retos"}>{admin?"Elige tres preguntas de TQ en directo para preparar el primero.":"Los retos de Personas aparecerán aquí cuando se abran."}</Empty>;
  return <ul className="wk-list">{challenges.map(challenge=><li key={challenge.id}><Link href={routeFor(challenge.id)}>
    <span className="wk-list-icon"><Icon name="award" size={23}/></span>
    <span className="wk-list-name"><b>{challenge.title}</b><small>{dateLabel(challenge.startsOn)} – {dateLabel(challenge.endsOn)}</small></span>
    <span className={"wk-badge wk-"+challenge.status}>{badge(challenge,admin)}</span>
    <Icon name="chevron" size={18}/>
  </Link></li>)}</ul>;
}

function Review({challenge,courses}) {
  const correctCount=challenge.review.filter(row=>row.chosenIndex!=null && row.chosenIndex===row.correctIndex).length;
  return <section className="tx-panel wk-panel">
    <div className="wk-section-head"><h2>Tu resultado</h2><strong>{correctCount} de {challenge.questions.length} aciertos</strong></div>
    <ol className="wk-review">{challenge.review.map((row,i)=>{
      const question=challenge.questions.find(q=>q.id===row.questionId);
      if (!question) return null;
      const hit=row.chosenIndex===row.correctIndex;
      const course=row.courseId && courses.find(c=>c.id===row.courseId);
      const material=course?.materials?.find(m=>m.id===row.materialId);
      const link=course && txHref("catalogo/"+encodeURIComponent(course.id))+(row.materialId?"?material="+encodeURIComponent(row.materialId)+"#"+encodeURIComponent(materialAnchor(row.materialId)):"");
      return <li key={question.id}>
        <p className="wk-question-meta">Pregunta {i+1} · {row.chosenIndex==null?"Sin responder":hit?"Acertada":"Para repasar"}</p>
        <h3>{question.text}</h3>
        {!hit && row.chosenIndex!=null && <p>Tu respuesta · {question.options[row.chosenIndex]}</p>}
        <p className="wk-correction"><Icon name="check" size={15}/>Correcta · {question.options[row.correctIndex]}</p>
        {row.explanation && <p>{row.explanation}</p>}
        {link && <Link className="tx-link" href={link}>Repasar {material?.title || course.title}<Icon name="arrow" size={15}/></Link>}
      </li>;
    })}</ol>
  </section>;
}

function Report({challenge}) {
  const stats=challenge.stats;
  return <section className="tx-panel wk-panel"><div className="wk-section-head"><h2>Participación</h2>
    <span>{stats.participants} {stats.participants===1?"participante":"participantes"} · {stats.completed} {stats.completed===1?"ha terminado":"han terminado"}</span></div>
    <ol className="wk-review">{challenge.questions.map((q,i)=>{
      const counts=stats.questions.find(row=>row.questionId===q.id);
      const answered=counts?.answered || 0, correct=counts?.correct || 0;
      return <li key={q.id}><p className="wk-question-meta">Pregunta {i+1}</p><h3>{q.text}</h3>
        <div className="wk-result-line"><progress value={correct} max={answered || 1} aria-label={"Aciertos en la pregunta "+(i+1)}/>
          <span>{answered?correct+" de "+answered+" respuestas correctas":"Aún sin respuestas"}</span></div></li>;
    })}</ol>
  </section>;
}

function Question({challenge,question,vote}) {
  const [option,setOption]=useState(null);
  const action=useAction();
  function submit(e) {
    e.preventDefault();
    if (option!==null) action.run(()=>vote(question.id,option));
  }
  return <form className="tx-panel wk-panel" onSubmit={submit}>
    <fieldset className="wk-answer-group" disabled={action.busy}>
      <legend><span className="wk-question-meta">Pregunta {challenge.answeredCount+1} de {challenge.questions.length}</span><strong>{question.text}</strong></legend>
      <div className="wk-choices">{question.options.map((text,i)=><label className="wk-choice" key={i}>
        <input type="radio" name="opcion" checked={option===i} onChange={()=>setOption(i)}/>
        <span className={"wk-letter wk-opt-"+i} aria-hidden="true">{"ABCD"[i]}</span><b>{text}</b>
      </label>)}</div>
    </fieldset>
    <ErrorBox message={action.error}/>
    <div className="wk-vote-actions"><Button type="submit" disabled={option===null || action.busy}>{action.busy?"Guardando…":"Confirmar respuesta"}</Button></div>
  </form>;
}

export function WeeklyChallenges({admin,data,notice,route}) {
  const router=useRouter(), version=useRef(0);
  const [state,setState]=useState(null), [error,setError]=useState(""), [editing,setEditing]=useState(false);
  const refresh=useCallback(async(signal)=>{
    const attempt=++version.current;
    try {
      const value=await request("GET",undefined,signal);
      if (!Array.isArray(value.challenges)) throw Error("No se pudieron leer los retos.");
      if (attempt===version.current && !signal?.aborted) {setState(value);setError("");}
    } catch (e) {if (attempt===version.current && !signal?.aborted) setError(e.message);}
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    const sync=()=>{if (document.visibilityState==="visible") refresh(controller.signal);};
    refresh(controller.signal);
    document.addEventListener("visibilitychange",sync);
    const timer=setInterval(sync,60000);
    return ()=>{++version.current;controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",sync);};
  },[refresh]);
  function accept(value) {
    if (!value.challenge?.id) throw Error("El campus no ha confirmado el cambio.");
    ++version.current;setError("");
    setState(current=>({...current,challenges:[value.challenge,...current.challenges.filter(c=>c.id!==value.challenge.id)]}));
    return value.challenge;
  }
  async function publish(fields) {
    const item=accept(await request("POST",fields));
    setEditing(false);notice("Reto publicado");router.push(routeFor(item.id));
  }
  const id=route[1], selected=state?.challenges.find(c=>c.id===id);
  async function vote(questionId,optionIndex) {
    try {const challenge=accept(await request("PUT",{challengeId:id,questionId,optionIndex}));notice(challenge.completed?"Reto completado":"Respuesta guardada");}
    catch(e) {if ([403,404,409,410].includes(e.status)) refresh();throw e;}
  }
  if (!state && !error) return <div className="tx-loading" role="status"><span/>Cargando retos.</div>;
  const retry=error && <div className="tx-panel"><ErrorBox message={error}/><Button onClick={()=>refresh()}>Reintentar</Button></div>;
  if (!state) return retry;
  if (id && (!selected || route.length>2)) return <Empty title="Reto no disponible"><Link className="tx-link" href={txHref("retos")}>Volver a los retos</Link></Empty>;
  const question=selected?.questions[selected.answeredCount];
  return <div className="wk-challenges">{retry}{id ? <>
    <Link className="tx-back" href={txHref("retos")}><Icon name="back" size={16}/> Retos por turnos</Link>
    <header className="wk-header"><div><p>{badge(selected,admin)} · Hasta el {dateLabel(selected.endsOn)}</p><h1>{selected.title}</h1></div>
      {!admin && <div className="wk-completion"><span>{selected.answeredCount} de {selected.questions.length} respondidas</span>
        <progress value={selected.answeredCount} max={selected.questions.length} aria-label="Preguntas respondidas"/></div>}
    </header>
    {admin ? <Report challenge={selected}/> : selected.review ? <Review challenge={selected} courses={data.courses}/> :
      selected.status==="open" && question ? <Question key={question.id} challenge={selected} question={question} vote={vote}/> :
      <Empty title="El plazo de este reto ha terminado"/>}
  </> : <>
    <Intro eyebrow={admin?"Departamento de Personas":"Mi aprendizaje"} title="Retos por turnos"
      description={admin?"Elige tres preguntas y abre la participación durante varios días.":"Responde a tu ritmo. Puedes salir y continuar en otro turno mientras el reto esté abierto."}
      action={admin && <Button icon="add" onClick={()=>setEditing(true)}>Nuevo reto</Button>}/>
    <ChallengeList challenges={state.challenges} admin={admin}/>
    {editing && <ChallengeEditor quizzes={state.quizzes || []} courses={data.courses.filter(c=>c.active!==false)} publish={publish} onClose={()=>setEditing(false)}/>}
  </>}</div>;
}
