"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {Button,Empty,ErrorBox,Field,Icon,Modal,txHref,useAction} from "./ui";
import "./team-insights.css";

const endpoint="/campus/apoyo/api";
const when=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeZone:"Atlantic/Canary"});
const date=value=>when.format(new Date(value));
const routeFor=id=>txHref("apoyo/"+encodeURIComponent(id));
const stageNames={assigned:"Pendiente de ensayar",awaiting:"Pendiente de observar",independent:"Realizado sin ayuda",
  support:"Necesita más apoyo",changed:"Plantilla actualizada",alreadyObserved:"Resuelto antes del ensayo"};

async function request(accountId,{body,center,signal}={}) {
  const res=await fetch(endpoint+(center?"?centro="+encodeURIComponent(center):""),{
    method:body?"POST":"GET",signal,credentials:"same-origin",cache:"no-store",
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,accountId})})});
  const model=await res.json().catch(()=>null);
  if(!res.ok || !model || model.accountId!==accountId)throw Error(model?.message || "No se pudo confirmar el seguimiento para esta cuenta.");
  return model;
}

function Back({href,label}) {
  return <Link className="ti-back tx-link" href={href}><Icon name="back" size={16}/>{label}</Link>;
}

function AssignmentList({items,admin}) {
  if(!items.length)return null;
  return <section className="tx-panel ti-list"><h2>{admin?"Seguimiento de refuerzos":"Mis refuerzos"}</h2>
    <ul>{items.map(item=><li key={item.id}><Link href={routeFor(item.id)}>
      <div><small>{admin?item.personName+" · ":""}{item.courseTitle}</small><strong>{item.step}</strong></div>
      <span className="ti-stage" data-stage={item.comparison.stage}>{stageNames[item.comparison.stage]}</span><Icon name="chevron" size={17}/>
    </Link></li>)}</ul>
  </section>;
}

function AssignDialog({subject,onClose,onSaved,accountId}) {
  const {step,person}=subject;
  const [guidance,setGuidance]=useState(person.note || "Repasa este paso y ensáyalo en voz alta. Explica qué harías y cómo comprobarías el resultado.");
  const [exercise,setExercise]=useState("Piensa en una situación de tu próximo turno. Describe cómo aplicarías este paso y qué podría observar tu responsable.");
  const action=useAction(),id=useRef(null);
  function submit(e) {
    e.preventDefault();
    action.run(async()=>{
      id.current??=newRequestId();
      const saved=await request(accountId,{body:{action:"assign",id:id.current,reviewId:person.reviewId,stepIndex:step.index,guidance,exercise}});
      onSaved(saved.id);
    });
  }
  return <Modal title="Asignar refuerzo" subtitle={person.name+" · "+subject.course.title} onClose={()=>{if(!action.busy)onClose();}}>
    <form className="tx-stack ti-form" onSubmit={submit}>
      <div className="ti-prompt"><span>Paso que se va a practicar</span><strong>{step.text}</strong></div>
      <Field label="Orientación para el alumno"><textarea rows={3} value={guidance} maxLength={1000} required disabled={action.busy} onChange={e=>setGuidance(e.target.value)}/></Field>
      <Field label="Ejercicio para su próximo turno"><textarea rows={3} value={exercise} maxLength={700} required disabled={action.busy} onChange={e=>setExercise(e.target.value)}/></Field>
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button>
        <Button type="submit" disabled={action.busy || !guidance.trim() || !exercise.trim()}>{action.busy?"Asignando…":"Asignar al alumno"}</Button></div>
    </form>
  </Modal>;
}

function Ratio({needs,observed}) {
  return <span className="ti-ratio"><span>{needs} de {observed} con apoyo</span>
    <progress aria-label="Pasos observados con apoyo" value={needs} max={observed || 1}/></span>;
}

function AdminPanel({model,center,setCenter,accountId,refresh,initialCourse,initialStep}) {
  const [courseId,setCourseId]=useState(initialCourse),[stepKey,setStepKey]=useState(initialStep),[subject,setSubject]=useState(null),[notice,setNotice]=useState("");
  const target=useRef(null);
  useEffect(()=>{
    if(window.location.hash==="#pasos-observados")target.current?.scrollIntoView({block:"start"});
  },[initialCourse,initialStep]);
  const course=model.courses.find(c=>c.id===courseId);
  const selected=course?.steps.find(s=>s.key===stepKey);
  const totals=model.summary;
  function choose(id) {setCourseId(id);setStepKey("");}
  return <>
    <div className="ti-filters">{model.centers.length>0 && <Field label="Centro"><select value={center} onChange={e=>{choose("");setCenter(e.target.value);}}>
      <option value="">Toda la empresa</option>{model.centers.map(c=><option key={c}>{c}</option>)}</select></Field>}
      <button type="button" className="tx-link" onClick={refresh}>Actualizar datos</button></div>
    <section className="ti-summary" aria-label="Apoyo según la última observación">
      {[[totals.peopleNeedingSupport,"Personas con apoyo pendiente"],[totals.stepsNeedingSupport,"Pasos que necesitan apoyo"],
        [totals.awaitingObservation,"Ensayos por observar"]].map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}
    </section>
    <section className="tx-panel ti-analysis"><div className="ti-section-head"><div><h2>Prácticas por curso</h2>
      <p>Cada paso cuenta una vez por observación. Abre un curso para ver qué paso necesita refuerzo.</p></div></div>
      {!model.courses.length ? <Empty title="Aún no hay pasos observados">{center?"Las observaciones de este centro aparecerán aquí.":
        <Link className="tx-link" href={txHref("validaciones")}>Abrir validaciones en tienda <Icon name="arrow" size={15}/></Link>}</Empty> :
      <div className="ti-course-rows">{model.courses.map(c=><div key={c.id}>
        <button type="button" className="ti-course" aria-expanded={courseId===c.id} onClick={()=>choose(courseId===c.id?"":c.id)}>
          <strong>{c.title}</strong><Ratio needs={c.needs} observed={c.observed}/><Icon name={courseId===c.id?"down":"chevron"} size={17}/>
        </button>
        {courseId===c.id && <div className="ti-drill"><h3>Pasos observados</h3>
          {c.steps.map(step=><div key={step.key} id={c.id===initialCourse && step.key===initialStep?"pasos-observados":undefined}
            ref={c.id===initialCourse && step.key===initialStep?target:null}><button type="button" className="ti-step" aria-expanded={selected?.key===step.key}
            onClick={()=>setStepKey(selected?.key===step.key?"":step.key)}>
            <span><small>Paso {step.index+1} · Plantilla {step.version}</small><strong>{step.text}</strong></span>
            <Ratio needs={step.needs} observed={step.observed}/><Icon name={selected?.key===step.key?"down":"chevron"} size={16}/>
          </button>
          {selected?.key===step.key && <section className="ti-people"><h4>Personas que necesitan este paso</h4>
            {step.people.length?<ul>{step.people.map(person=><li key={person.reviewId}><div><strong>{person.name}</strong>
              <small>{[person.center,date(person.at)].filter(Boolean).join(" · ")}</small></div>
              {person.assignmentId?<Link className="tx-link" href={routeFor(person.assignmentId)}>Ver refuerzo <Icon name="arrow" size={14}/></Link>:
                <Button variant="light" onClick={()=>setSubject({step,person,course:c})}>Asignar refuerzo</Button>}</li>)}</ul>:
              <p>La última observación disponible no deja este paso pendiente para ninguna persona activa con la plantilla actual.</p>}</section>}
          </div>)}</div>}
      </div>)}</div>}
    </section>
    {notice && <p className="ti-notice" role="status">{notice}</p>}
    <AssignmentList items={model.assignments} admin/>
    {subject && <AssignDialog subject={subject} accountId={accountId} onClose={()=>setSubject(null)}
      onSaved={()=>{setSubject(null);setNotice("El alumno ya tiene el refuerzo en su campus.");refresh();}}/>}
  </>;
}

function Details({item,admin,accountId,refresh}) {
  const [response,setResponse]=useState(""),action=useAction();
  const compare=item.comparison;
  function submit(e) {
    e.preventDefault();
    action.run(async()=>{await request(accountId,{body:{action:"rehearse",id:item.id,response}});refresh();});
  }
  return <><header className="ti-title"><p>{admin?item.personName+" · ":""}{item.courseTitle}</p><h1>{item.step}</h1></header>
    <section className="tx-panel ti-detail"><div className="ti-section-head"><h2>Refuerzo de tres minutos</h2><span className="ti-stage" data-stage={compare.stage}>{stageNames[compare.stage]}</span></div>
      <div className="ti-prompt"><span>Orientación de Personas</span><p>{item.guidance}</p></div>
      <h3>Ensaya la situación</h3><p>{item.exercise}</p>
      {item.practice?<div className="ti-practice"><strong>{admin?"Ensayo del alumno":"Tu ensayo"} · {date(item.practice.at)}</strong><p>{item.practice.response}</p></div>:
        !admin && compare.stage==="assigned"?<form className="tx-stack ti-form" onSubmit={submit}>
          <Field label="¿Qué harías durante el turno?"><textarea required minLength={12} maxLength={1200} rows={4} value={response}
            disabled={action.busy} onChange={e=>setResponse(e.target.value)}/></Field><ErrorBox message={action.error}/>
          <div><Button type="submit" disabled={action.busy || response.trim().length<12}>{action.busy?"Guardando…":"Registrar mi ensayo"}</Button></div>
        </form>:null}
    </section>
    <section className="tx-panel ti-comparison"><h2>Antes y después en tienda</h2>
      <ol><li><small>Observación inicial · {date(item.baselineAt)}</small><strong>Necesitó apoyo</strong>{item.note && <p>{item.note}</p>}</li>
        <li><small>Siguiente observación{compare.at && " · "+date(compare.at)}</small>
          <strong>{compare.stage==="assigned"?"A la espera del ensayo":stageNames[compare.stage]}</strong>
          {compare.reviewer && <p>{compare.reviewer}</p>}{compare.note && <p>{compare.note}</p>}
          {compare.stage==="awaiting" && <p>La próxima observación de este paso en tienda permitirá comparar los dos resultados.</p>}
          {compare.stage==="changed" && <p>Los pasos del curso han cambiado. La comparación se conserva con la plantilla original.</p>}
        </li></ol>
      {admin && compare.stage==="awaiting" && <Link className="tx-button light" href={txHref("validaciones")+"?inscripcion="+encodeURIComponent(item.enrollmentId)}>Registrar nueva observación <Icon name="arrow" size={16}/></Link>}
    </section></>;
}

export function TeamInsights({route,user}) {
  const query=useSearchParams(),initialCourse=query.get("curso") || "",initialStep=query.get("paso") || "";
  const [center,setCenter]=useState(""),[model,setModel]=useState(null),[error,setError]=useState(""),[revision,setRevision]=useState(0);
  const refresh=()=>setRevision(value=>value+1);
  useEffect(()=>{
    const controller=new AbortController();setError("");
    request(user.id,{center,signal:controller.signal}).then(value=>{if(!controller.signal.aborted)setModel(value);})
      .catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[user.id,revision,center]);
  const id=route[1],admin=user.role==="admin";
  const item=model?.assignments.find(a=>a.id===id);
  return <div className="ti-page">
    <Back href={id?txHref("apoyo"):"/campus"} label={id?(admin?"Apoyo del equipo":"Mis refuerzos"):"Inicio"}/>
    {error?<div className="tx-panel"><ErrorBox message={error}/><Button variant="light" onClick={refresh}>Volver a intentar</Button></div>:
      !model || model.accountId!==user.id || (admin && model.center!==center)?<p role="status" className="tx-loading">Cargando las prácticas…</p>:
      id?(item && route.length===2?<Details key={item.id} item={item} admin={admin} accountId={user.id} refresh={refresh}/>:<Empty title="Refuerzo no disponible"/>):<>
        <header className="ti-title"><h1>{admin?"¿Dónde necesita apoyo el equipo?":"Mis refuerzos en tienda"}</h1>
          <p>{admin?"Consulta qué pasos requieren ayuda en tienda y asigna una práctica breve a quien la necesite.":"Practica el paso que te ha señalado tu responsable y consulta la siguiente observación."}</p></header>
        {admin?<AdminPanel key={JSON.stringify([initialCourse,initialStep])} model={model} center={center} setCenter={setCenter}
          accountId={user.id} refresh={refresh} initialCourse={center?"":initialCourse} initialStep={center?"":initialStep}/>:
          model.assignments.length?<AssignmentList items={model.assignments}/>:<Empty title="Todavía no tienes refuerzos asignados">Cuando Personas te asigne un refuerzo, podrás practicarlo aquí.</Empty>}
      </>}
  </div>;
}
