"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useCallback,useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {Button,Empty,ErrorBox,Field,Icon,Intro,Modal,Search,matches,useAction} from "./ui";
import "./store-validation.css";

const endpoint="/campus/validaciones/api";
const statuses={pending:"Pendiente de observar",support:"Necesita apoyo",validated:"Validada en tienda"};
const creditLabels={accredited:"Formación acreditada",expired:"Acreditación caducada",pending:"Formación pendiente de acreditar",uncredited:"Convocatoria cerrada sin acreditar"};
const dateFormat=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeStyle:"short",timeZone:"Atlantic/Canary"});

async function request(method="GET",body,signal) {
  const res=await fetch(endpoint,{method,signal,credentials:"same-origin",cache:"no-store",
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  const result=await res.json().catch(()=>null);
  if (!res.ok || !result) throw Object.assign(Error(result?.message || "No se pudo acceder a las validaciones."),{status:res.status});
  if (method!=="GET" && !result.ok) throw Error("El campus no ha confirmado el cambio.");
  return result;
}

function PracticeStatus({status}) {
  return <span className={"validation-status is-"+status}><Icon name={status==="validated"?"check":status==="support"?"personas":"clock"} size={14}/>{statuses[status]}</span>;
}

function TemplateEditor({model,onSave,onClose,onConflict}) {
  const [courseId,setCourseId]=useState(model.templates[0]?.courseId || model.courses[0]?.id || "");
  const template=model.templates.find(t=>t.courseId===courseId);
  const [steps,setSteps]=useState(template?.steps || ["","",""]);
  const [version,setVersion]=useState(template?.version || 0);
  const action=useAction();
  function choose(id) {
    const selected=model.templates.find(t=>t.courseId===id);
    setCourseId(id);setSteps(selected?.steps || ["","",""]);setVersion(selected?.version || 0);
  }
  const submit=event=>{
    event.preventDefault();
    action.run(async()=>{
      const clean=steps.map(s=>s.trim());
      if (clean.some(s=>!s)) throw Error("Describe los tres pasos de la operación.");
      try {await request("PUT",{kind:"template",courseId,steps:clean,expectedVersion:version});}
      catch(err) {if (err.status===409) onConflict();throw err;}
      onSave("Pasos de observación guardados");
    });
  };
  return <Modal title="Configurar pasos" onClose={()=>{if (!action.busy) onClose();}}>
    {model.courses.length ? <form className="tx-stack" onSubmit={submit}>
      <Field label="Curso"><select required value={courseId} onChange={e=>choose(e.target.value)} disabled={action.busy}>
        {model.courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
      </select></Field>
      <p className="tx-quiet">Describe tres acciones que la persona responsable pueda observar durante la operación.</p>
      {steps.map((s,i)=><Field key={i} label={"Paso "+(i+1)}><input required maxLength={190} value={s} onChange={e=>setSteps(steps.map((v,j)=>j===i?e.target.value:v))} disabled={action.busy}/></Field>)}
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button><Button type="submit" disabled={action.busy}>Guardar pasos</Button></div>
    </form> : <Empty title="Aún no hay cursos disponibles"/>}
  </Modal>;
}

function ReviewersEditor({model,notice,onClose,refresh}) {
  const [center,setCenter]=useState(model.centers[0] || ""),[personId,setPersonId]=useState("");
  const [reviewers,setReviewers]=useState(model.reviewers);
  const action=useAction();
  const present=reviewers.filter(r=>r.center===center);
  const choices=model.people.filter(p=>p.center===center && !present.some(r=>r.personId===p.id));
  async function change(id,enabled) {
    await request("PUT",{kind:"reviewer",personId:id,center,enabled});
    setReviewers(rows=>enabled?[...rows,{personId:id,center}]:rows.filter(r=>r.personId!==id || r.center!==center));
    setPersonId("");refresh();notice(enabled?"Responsable asignado":"Asignación retirada");
  }
  return <Modal title="Gestionar responsables" onClose={()=>{if(!action.busy) onClose();}}>
    {model.centers.length?<div className="tx-stack">
      <Field label="Tienda o centro"><select value={center} disabled={action.busy} onChange={e=>{setCenter(e.target.value);setPersonId("");}}>
        {model.centers.map(c=><option key={c}>{c}</option>)}
      </select></Field>
      <div><h3>Responsables del centro</h3>
        {present.length ? <ul className="validation-reviewers">{present.map(r=><li key={r.personId}>
          <strong>{model.people.find(p=>p.id===r.personId)?.name || "Cuenta de responsable"}</strong>
          <button type="button" className="tx-link" disabled={action.busy} onClick={()=>action.run(()=>change(r.personId,false))}>Retirar asignación</button>
        </li>)}</ul> : <p className="tx-quiet">Este centro aún no tiene responsable asignado.</p>}
      </div>
      {choices.length>0 && <form className="tx-stack" onSubmit={e=>{e.preventDefault();action.run(()=>change(personId,true));}}>
        <Field label="Persona del centro"><select required value={personId} disabled={action.busy} onChange={e=>setPersonId(e.target.value)}>
          <option value="">Selecciona una persona</option>{choices.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
        </select></Field>
        <div className="tx-form-actions"><Button type="submit" disabled={action.busy || !personId}>Asignar responsable</Button></div>
      </form>}
      <ErrorBox message={action.error}/>
    </div>:<Empty title="Todavía no hay centros con personal activo"/>}
  </Modal>;
}

function RecordReview({row,onClose,onSave,onConflict}) {
  const [checks,setChecks]=useState([null,null,null]),[note,setNote]=useState("");
  const id=useRef(null),action=useAction();
  function submit(event) {
    event.preventDefault();
    action.run(async()=>{
      if (checks.some(c=>c===null)) throw Error("Indica el resultado de los tres pasos.");
      id.current ||= newRequestId();
      const latest=row.reviews.at(-1);
      try {
        await request("POST",{kind:"review",id:id.current,enrollmentId:row.enrollmentId,templateVersion:row.templateVersion,
          previousReviewId:latest?.id ?? null,checks,note:note.trim()});
      } catch(err) {if (err.status===409) onConflict();throw err;}
      onSave("Observación guardada");
    });
  }
  return <Modal title="Registrar observación" subtitle={row.personName+" · "+row.courseTitle} onClose={()=>{if(!action.busy) onClose();}}>
    <form className="tx-stack" onSubmit={submit}>
      {row.steps.map((step,i)=><fieldset key={i} className="validation-step-check" disabled={action.busy}>
        <legend><span>Paso {i+1}</span> {step}</legend>
        <div>{[[true,"Lo realiza sin ayuda"],[false,"Necesita apoyo"]].map(([value,label])=><label key={label}>
          <input required type="radio" name={"step-"+i} checked={checks[i]===value} onChange={()=>setChecks(checks.map((v,j)=>i===j?value:v))}/> {label}
        </label>)}</div>
      </fieldset>)}
      <Field label="Nota para el alumno (opcional)"><textarea maxLength={1000} value={note} rows={3} onChange={e=>setNote(e.target.value)} disabled={action.busy}/></Field>
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button><Button type="submit" disabled={action.busy}>Guardar observación</Button></div>
    </form>
  </Modal>;
}

function Assignment({row,canObserve,onObserve}) {
  const history=[...row.reviews].reverse();
  const showCurrentSteps=row.steps.length>0 && history[0]?.templateVersion!==row.templateVersion;
  return <article className="tx-panel validation-assignment">
    <header>
      <div><span className="validation-person">{[row.personName,row.center].filter(Boolean).join(" · ")}</span>
        <h2>{row.courseTitle}</h2>{row.editionTitle && row.editionTitle!==row.courseTitle && <p className="tx-quiet">{row.editionTitle}</p>}</div>
      <PracticeStatus status={row.status}/>
    </header>
    <p className="validation-course-credit"><Icon name="award" size={16}/> {creditLabels[row.creditStatus]}</p>
    {canObserve && <Button icon="checklist" onClick={onObserve}>{row.status==="support"?"Volver a observar":"Registrar observación"}</Button>}
    {showCurrentSteps && <details className="validation-history">
      <summary>Ver pasos de la práctica</summary>
      <ol className="validation-next-steps">{row.steps.map((s,i)=><li key={i}>{s}</li>)}</ol>
    </details>}
    {history.length>0 && <details className="validation-history">
      <summary>Historial de observaciones ({history.length})</summary>
      <ol>{history.map(review=><li key={review.id}>
        <div className="validation-history-head"><strong>{dateFormat.format(new Date(review.createdAt))}</strong><PracticeStatus status={review.status}/></div>
        <p className="tx-quiet">{review.reviewerName}</p>
        <ul>{review.steps.map((s,i)=><li key={i}><Icon name={review.checks[i]?"check":"personas"} size={15}/>
          <span>{s}<small>{review.checks[i]?"Realizado sin ayuda":"Necesita apoyo"}</small></span></li>)}</ul>
        {review.note && <p className="validation-note">{review.note}</p>}
      </li>)}</ol>
    </details>}
  </article>;
}

export function StoreValidation() {
  const params=useSearchParams(), personFilter=params.get("persona"), enrollmentFilter=params.get("inscripcion");
  const [model,setModel]=useState(null), [error,setError]=useState(""), [attempt,setAttempt]=useState(0);
  const [editor,setEditor]=useState(""),[subject,setSubject]=useState(null),[message,setMessage]=useState("");
  const [filter,setFilter]=useState(""),[credit,setCredit]=useState(""),[center,setCenter]=useState(""),[term,setTerm]=useState("");
  const refresh=useCallback(()=>setAttempt(n=>n+1),[]);
  useEffect(()=>{
    const controller=new AbortController();
    request("GET",null,controller.signal).then(result=>{
      if (controller.signal.aborted) return;
      if (!Array.isArray(result.assignments)) throw Error("No se pudieron leer las inscripciones.");
      setModel(result);setError("");
    }).catch(err=>{if (!controller.signal.aborted) setError(err.message);});
    const visible=()=>{if(document.visibilityState==="visible")refresh();};
    document.addEventListener("visibilitychange",visible);
    return ()=>{controller.abort();document.removeEventListener("visibilitychange",visible);};
  },[attempt,refresh]);
  function saved(text) {setSubject(null);setEditor("");setMessage(text);refresh();}
  if (error) return <div className="tx-panel"><ErrorBox message={error}/><Button onClick={refresh}>Reintentar</Button></div>;
  if (!model) return <div className="tx-loading" role="status"><span/>Cargando prácticas en tienda.</div>;
  const manage=model.canManage, review=model.canReview;
  const scoped=model.assignments.filter(r=>(!personFilter || r.personId===personFilter) && (!enrollmentFilter || enrollmentFilter===r.enrollmentId));
  const centers=[...new Set(scoped.map(r=>r.center).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
  const list=scoped.filter(r=>(!filter || filter===r.status) && (!credit || credit===r.creditStatus) && (!center || center===r.center) && matches([r.personName,r.courseTitle,r.editionTitle,r.center].join(" "),term.trim()));
  return <div className="validation-desk">
    <Intro title="Validación en tienda" description={manage?"Configura las prácticas y consulta quién ya aplica cada operación en tienda.":review?"Registra las prácticas de tu centro y consulta las observaciones pendientes.":"Consulta cómo avanzas en las prácticas de tus cursos."}
      action={manage && <div className="tx-actions"><Button variant="light" icon="personas" onClick={()=>{setEditor("reviewers");setMessage("");}}>Gestionar responsables</Button>
        <Button icon="checklist" onClick={()=>{setEditor("template");setMessage("");}}>Configurar pasos</Button></div>}/>
    {message && <p role="status" className="validation-message"><Icon name="check" size={16}/>{message}</p>}
    {(enrollmentFilter || (personFilter && (manage || review))) && <Link className="tx-back" href="/campus/validaciones"><Icon name="back" size={15}/>{manage || review?"Ver todo el seguimiento":"Ver todas mis prácticas"}</Link>}
    {scoped.length>0 && <div className="validation-filters">
      <Search value={term} onChange={setTerm} placeholder={manage || review?"Buscar por persona o curso":"Buscar por curso"}/>
      {centers.length>1 && <Field label="Centro"><select value={center} onChange={e=>setCenter(e.target.value)}><option value="">Todos los centros</option>{centers.map(c=><option key={c}>{c}</option>)}</select></Field>}
      {(manage || review) && <Field label="Formación"><select value={credit} onChange={e=>setCredit(e.target.value)}><option value="">Todas las inscripciones</option>{Object.entries(creditLabels).map(([v,s])=><option value={v} key={v}>{s}</option>)}</select></Field>}
      <Field label="Práctica"><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos los estados</option>{Object.entries(statuses).map(([v,s])=><option value={v} key={v}>{s}</option>)}</select></Field>
    </div>}
    {list.length ? <div className="validation-assignments">{list.map(row=><Assignment key={row.enrollmentId} row={row}
      canObserve={row.reviewable && row.steps.length===3 && row.templateVersion>0 && row.status!=="validated"}
      onObserve={()=>{setSubject(row);setMessage("");}}/>)}</div> :
      <Empty title={scoped.length?"Ninguna práctica coincide con los filtros":"Todavía no hay prácticas asignadas"}>{scoped.length?
        <button type="button" className="tx-link" onClick={()=>{setFilter("");setCredit("");setCenter("");setTerm("");}}>Quitar filtros</button>:
        manage?"Configura los tres pasos de un curso con personas inscritas para empezar a observarlo.":"Las prácticas aparecerán aquí cuando Personas configure tu curso."}</Empty>}
    {editor==="template" && manage && <TemplateEditor model={model} onClose={()=>setEditor("")} onSave={saved} onConflict={refresh}/>}
    {editor==="reviewers" && manage && <ReviewersEditor model={model} onClose={()=>setEditor("")} refresh={refresh} notice={setMessage}/>}
    {subject && (manage || review) && <RecordReview row={subject} onClose={()=>setSubject(null)} onSave={saved} onConflict={refresh}/>}
  </div>;
}
