"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {newRequestId} from "../request-id";
import {Button, Empty, ErrorBox, Field, Icon, Intro, Modal, Search, Status, dateLabel, matches, txHref, useAction} from "./ui";
import "./course-updates.css";

const endpoint = "/campus/novedades/api";

async function callUpdates(courseId, body, signal) {
  const url = courseId ? endpoint + "?courseId=" + encodeURIComponent(courseId) : endpoint;
  const response = await fetch(url, body
    ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}
    : {cache:"no-store",signal});
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "No se pudieron cargar las novedades.");
  return result;
}

function PublishChange({accountId,course,previous,onClose,onSaved}) {
  const [id] = useState(newRequestId);
  const [materialId,setMaterialId] = useState(previous?.materialId || "");
  const [before,setBefore] = useState(previous?.after || "");
  const action = useAction();
  const material = course.materials.find(m => m.id === materialId);
  function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      await callUpdates(null,{action:"publish",accountId,id,courseId:course.id,expectedVersion:course.version,materialId,step:form.step,before,
        after:form.after,question:form.question,options:[form.a,form.b],correctIndex:Number(form.correctIndex),explanation:form.explanation});
      onSaved();
    });
  }
  return <Modal title="Publicar un cambio" subtitle={course.title} onClose={onClose}>
    <form onSubmit={submit} className="tx-form-grid cu-publish">
      <Field label="Origen del cambio" wide><select value={materialId} disabled={!!previous} onChange={event=>{setMaterialId(event.target.value);setBefore("");}}>
        <option value="">Paso del curso</option>{course.materials.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
      </select></Field>
      {material && <details className="tx-wide cu-source" open><summary>Texto actual de la lección</summary><p>{material.text}</p></details>}
      <Field label="Paso que cambia" wide><input required name="step" readOnly={!!previous} defaultValue={previous?.step} maxLength={160} placeholder="Por ejemplo, identificar una pieza al recibirla"/></Field>
      <Field label="Antes" hint={material ? "Copia el fragmento exacto que vas a sustituir en la lección." : undefined}><textarea required rows={3} readOnly={!!previous} maxLength={2000} value={before} onChange={e=>setBefore(e.target.value)}/></Field>
      <Field label="Ahora" hint={material ? "Este texto quedará publicado también en la lección." : undefined}><textarea required name="after" rows={3} maxLength={2000}/></Field>
      <h3 className="tx-wide">Comprobación para el alumnado</h3>
      <Field label="Pregunta de comprobación" wide><textarea required name="question" maxLength={420} rows={2} placeholder="Plantea una situación en la que haya que aplicar el nuevo paso."/></Field>
      <Field label="Respuesta A"><input required name="a" maxLength={240}/></Field>
      <Field label="Respuesta B"><input required name="b" maxLength={240}/></Field>
      <Field label="Respuesta correcta" wide><select name="correctIndex" defaultValue="" required><option value="" disabled>Elige una respuesta</option><option value="0">A</option><option value="1">B</option></select></Field>
      <Field label="Explicación" wide><textarea required rows={2} name="explanation" maxLength={650} placeholder="Explica por qué se aplica el nuevo paso."/></Field>
      <p className="tx-quiet tx-wide">Las personas que ya hayan acreditado este curso recibirán el cambio en su campus.</p>
      <div className="tx-wide"><ErrorBox message={action.error}/><div className="tx-form-actions">
        <Button variant="light" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={action.busy}>{action.busy ? "Publicando…" : "Publicar cambio"}</Button>
      </div></div>
    </form>
  </Modal>;
}

function ChangeCard({accountId,change,admin,onEdit,onComplete}) {
  const action = useAction();
  const [answer,setAnswer] = useState("");
  const [feedback,setFeedback] = useState(null);
  const superseded = change.status === "superseded";
  const done = !!change.completedAt || !!feedback?.completed;
  const explanation = feedback?.explanation || change.explanation;
  async function submit(event) {
    event.preventDefault();
    await action.run(async()=>{
      const result = await callUpdates(null,{action:"review",accountId,id:change.id,answer:Number(answer)});
      setFeedback(result);
      if (result.completed) onComplete();
    });
  }
  return <article className="tx-panel cu-revision">
    <div className="cu-meta"><span>Versión {change.version} · {dateLabel(change.publishedAt)}</span>
      {superseded ? <Status>Sustituida</Status> : admin ? <Status>Publicada</Status> : done ? <Status value="accredited">Comprobada</Status> : <Status value="pending">Por comprobar</Status>}
    </div>
    <h2>{change.step}</h2>
    <p className="cu-origin"><Icon name={change.materialId ? "catalogo" : "layers"} size={15}/>{change.sourceTitle}</p>
    <div className="cu-compare">
      <div><h3>Antes</h3><p>{change.before}</p></div>
      <div><h3><Icon name="arrow" size={14}/> Ahora</h3><p>{change.after}</p></div>
    </div>
    {admin ? <div className="cu-editor-actions"><details><summary>Ver comprobación · {change.recipients} {change.recipients === 1 ? "destinatario" : "destinatarios"}</summary>
      <p><b>{change.question}</b></p><p>{change.options[change.correctIndex]}</p><p>{explanation}</p></details>
      {!superseded && onEdit && <Button variant="light" icon="edit" onClick={()=>onEdit(change)}>Actualizar este paso</Button>}</div> :
      !superseded && <div className="cu-check">
        {done ? <div role="status"><h3><Icon name="check"/> Cambio comprobado</h3><p>{explanation}</p></div> :
          <form onSubmit={submit}>
            <fieldset disabled={action.busy}><legend>{change.question}</legend>
              {change.options.map((text,index)=><label className="cu-option" key={index}><input type="radio" name={"answer-"+change.id}
                value={index} required checked={answer === String(index)} onChange={e=>setAnswer(e.target.value)}/><span>{text}</span></label>)}
            </fieldset>
            {explanation && <p className="cu-feedback" role="status"><strong>Revisa el nuevo paso.</strong> {explanation}</p>}
            <ErrorBox message={action.error}/><Button type="submit" disabled={answer === "" || action.busy}>{action.busy ? "Comprobando…" : "Comprobar respuesta"}</Button>
          </form>}
      </div>}
  </article>;
}

function CourseIndex({courses,admin}) {
  const [query,setQuery] = useState("");
  const visible = courses.filter(c => matches([c.title,c.code].join(" "),query)).sort((a,b) => b.pending-a.pending || b.total-a.total || a.title.localeCompare(b.title,"es"));
  return <>
    <Intro eyebrow={admin ? "Departamento de Personas" : "Formación continua"} title={admin ? "Novedades de los cursos" : "Qué ha cambiado desde tu última vez"}
      description={admin ? "Selecciona un curso para publicar un cambio o consultar sus versiones." : "Repasa los pasos que han cambiado desde que acreditaste tus cursos."}/>
    {courses.length > 0 && <Search placeholder="Buscar por curso o código" value={query} onChange={setQuery}/>}
    {visible.length ? <div className="cu-course-list">{visible.map(c=><Link className="cu-course" key={c.id} href={txHref("novedades/"+encodeURIComponent(c.id))}>
      <span className="cu-course-symbol"><Icon name="layers" size={23}/></span>
      <div><small>{c.code}</small><h2>{c.title}</h2><p>{admin ? c.total === 0 ? "Sin cambios publicados" : c.total+" "+(c.total===1 ? "cambio publicado" : "cambios publicados") :
        c.pending === 0 ? "Al día" : c.pending+" "+(c.pending===1 ? "cambio por comprobar" : "cambios por comprobar")}</p></div><Icon name="arrow" size={19}/>
    </Link>)}</div> : <Empty title={query ? "Ningún curso coincide con tu búsqueda" : admin ? "Todavía no hay cursos" : "Estás al día"}>
      {!query && (admin ? <Link href={txHref("catalogo")}>Abrir catálogo</Link> : "Cuando Personas actualice un curso que ya hayas acreditado, verás aquí el paso que cambia.")}
    </Empty>}
  </>;
}

function UpdatesView({courseId,expectedAccount,admin,notice,refresh}) {
  const [result,setResult] = useState(null);
  const [error,setError] = useState("");
  const [nonce,setNonce] = useState(0);
  const [editor,setEditor] = useState(null);
  const reload = () => setNonce(n=>n+1);
  useEffect(()=>{
    const abort = new AbortController();
    setError("");
    callUpdates(courseId,null,abort.signal).then(data=>{
      if (data.accountId!==expectedAccount) throw Error("La cuenta ha cambiado. Vuelve a abrir el campus.");
      if (!abort.signal.aborted) setResult(data);
    })
      .catch(e=>{if (!abort.signal.aborted) setError(e.message);});
    return ()=>abort.abort();
  },[courseId,expectedAccount,nonce]);
  function onSaved() {
    setEditor(null);
    notice?.("Cambio publicado");
    reload();
    // The catalog shares the training snapshot, including the updated lesson text.
    refresh?.().catch(()=>notice?.("Cambio publicado. Vuelve a abrir la ficha para consultar el texto actualizado."));
  }
  if (error) return <div className="tx-panel"><ErrorBox message={error}/><Button onClick={reload}>Volver a intentar</Button></div>;
  if (!result) return <p className="tx-quiet" role="status">Cargando novedades…</p>;
  if (!courseId) return <CourseIndex courses={result.courses} admin={admin}/>;
  const {accountId,course,changes} = result;
  const history = changes.filter(c=>c.status === "superseded");
  return <>
    <Link className="tx-back" href={txHref("novedades")}><Icon name="back"/> Novedades de los cursos</Link>
    <Intro eyebrow={course.code} title={course.title} description={admin ? "Historial de cambios y comprobaciones del curso." : "Compara las dos versiones y pon a prueba el nuevo paso."}
      action={admin && course.active && <Button icon="add" onClick={()=>setEditor({})}>Publicar un cambio</Button>}/>
    <Link className="cu-catalog-link" href={txHref("catalogo/"+encodeURIComponent(courseId))}><Icon name="catalogo" size={16}/> Ver ficha del curso</Link>
    <div className="cu-changes">{changes.filter(c=>c.status !== "superseded").map(c=><ChangeCard key={c.id} accountId={accountId} change={c} admin={admin} onEdit={course.active ? setEditor : null} onComplete={reload}/>)}</div>
    {!changes.length && <Empty title={admin ? "Todavía no hay cambios publicados" : "Estás al día"}>{admin ? "Publica el primer cambio cuando se actualice un paso del curso." : "Aquí aparecerán los cambios publicados después de tu acreditación."}</Empty>}
    {history.length > 0 && <details className="cu-history">
      <summary>Versiones anteriores ({history.length})</summary><div className="cu-changes">{history.map(c=><ChangeCard key={c.id} change={c} admin={admin}/>)}</div></details>}
    {editor && <PublishChange accountId={accountId} course={course} previous={editor.id ? editor : null} onClose={()=>setEditor(null)} onSaved={onSaved}/>}
  </>;
}

export function CourseUpdates({route,admin,user,notice,refresh}) {
  const courseId = route[1] || "";
  if(route.length>2) return <Empty title="Página no disponible"><Link href={txHref("novedades")}>Volver a novedades</Link></Empty>;
  return <UpdatesView key={user.id+":"+courseId} courseId={courseId} expectedAccount={user.id} admin={admin} notice={notice} refresh={refresh}/>;
}
