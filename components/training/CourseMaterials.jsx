"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import { useEffect, useState } from "react";
import { materialHref, materialVideo } from "../../server/material-links.cjs";
import {courseLessonOrder} from "../../server/course-lessons.cjs";
import { Button, ErrorBox, Field, Icon, Modal, txHref, useAction } from "./ui";
import {CourseVideo} from "./CourseVideo";
import {LessonGroupsEditor,groupCourseLessons} from "./LessonGroups";
import {materialAnchor,progressRequest,useCourseProgress} from "./course-progress";
import "./course-video.css";

const formats=".pdf,.pptx,.docx,.xlsx,.mp4,.webm,.mp3,.jpg,.jpeg,.png,.webp";
const coursePath=id=>"/courses/"+encodeURIComponent(id)+"/materials";
const labels={file:"Archivo",link:"Enlace",text:"Lección de texto"};

function MaterialEditor({course,mutate,notice,onClose}) {
  const [kind,setKind]=useState("file"), [title,setTitle]=useState(""), [file,setFile]=useState(null);
  const [uploaded,setUploaded]=useState(null), [progress,setProgress]=useState("");
  const action=useAction();
  function chooseFile(event) {
    const selected=event.target.files?.[0] || null;
    setUploaded(null);
    setFile(selected);
    if (selected && (!title || title===file?.name)) setTitle(selected.name.slice(0,140));
  }
  async function publish(fields) {
    let payload={kind,title};
    if (kind==="file") {
      if (!file || !file.size || file.size>50*1024*1024) throw Error("Elige un archivo de hasta 50 MB con contenido.");
      const meta={name:file.name,size:file.size};
      let id=uploaded;
      if (!id) {
        setProgress("Preparando archivo…");
        const res=await fetch("/api/training"+coursePath(course.id)+"/prepare",{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(meta)
        });
        const ticket=await res.json().catch(()=>({}));
        if (!res.ok) throw Error(ticket.message || "No se pudo preparar la subida.");
        setProgress("Subiendo archivo…");
        const headers={"Content-Type":ticket.mime};
        const publicKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        if (publicKey) headers.apikey=publicKey;
        const transfer=await fetch(ticket.uploadUrl,{method:"PUT",credentials:"omit",headers,body:file});
        if (!transfer.ok) throw Error("La subida no se ha completado. Revisa la conexión y vuelve a intentarlo.");
        id=ticket.id;
        setUploaded(id);
      }
      payload={...payload,...meta,id};
    } else if (kind==="link") payload.href=fields.get("href");
    else payload.text=fields.get("text");
    setProgress("Publicando contenido…");
    await mutate("POST",coursePath(course.id),payload);
    notice("Contenido publicado");
    onClose();
  }
  return <Modal title="Añadir contenido" subtitle={course.title} onClose={()=>{if (!action.busy) onClose();}}>
    <form className="tx-stack" onSubmit={event=>{
      event.preventDefault();
      const values=new FormData(event.currentTarget);
      action.run(async()=>{try {await publish(values);} finally {setProgress("");}});
    }}>
      <Field label="Tipo de contenido"><select value={kind} onChange={event=>setKind(event.target.value)} disabled={action.busy}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
      {kind==="file" && <Field label="Archivo del curso" hint="PDF, Word, PowerPoint, Excel, MP4, WebM, MP3 o imagen. Máximo 50 MB.">
        <input type="file" accept={formats} onChange={chooseFile} disabled={action.busy} required={!file}/>
        {file && <small>{file.name}</small>}
      </Field>}
      <Field label="Título del material"><input required maxLength={140} value={title} onChange={event=>setTitle(event.target.value)} disabled={action.busy}/></Field>
      {kind==="link" && <Field label="Dirección del recurso"><input name="href" type="url" required placeholder="https://" maxLength={2048} disabled={action.busy}/></Field>}
      {kind==="text" && <Field label="Texto de la lección"><textarea name="text" rows={7} maxLength={16000} required disabled={action.busy}/></Field>}
      <ErrorBox message={action.error}/>
      {progress && <p className="tx-quiet" role="status">{progress}</p>}
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button><Button type="submit" disabled={action.busy}>Publicar contenido</Button></div>
    </form>
  </Modal>;
}

function MaterialLink({href,title,filename,...playback}) {
  const video=materialVideo(href,filename);
  if (video) return <CourseVideo key={href} href={href} title={title} video={video} {...playback}/>;
  return <a className="tx-list-row" href={href} target="_blank" rel="noreferrer">
    <Icon name={filename?"catalogo":"external"}/><span><b>{title}</b><small>{filename || labels.link}</small></span><Icon name="arrow" size={16}/>
  </a>;
}

export function CourseMaterials({course,admin,enrolled,accountId,mutate,notice,refresh}) {
  const [editing,setEditing]=useState(false);
  const [orderOverride,setOrderOverride]=useState(null);
  const [savedGroups,setSavedGroups]=useState(null);
  const groups=savedGroups ?? course.lessonGroups ?? [];
  function refreshOutline() {
    refresh?.().catch(()=>notice("Cambios guardados. Recarga para actualizar la ficha."));
  }
  const action=useAction();
  const params=useSearchParams(), selected=params.get("material"), rawStart=params.get("desde");
  const from=rawStart && /^\d{1,8}(?:\.\d{1,3})?$/.test(rawStart)?Number(rawStart):null;
  const legacy=materialHref(course.contentUrl);
  const items=course.materials || [];
  const byId=new Map(items.map(item=>[item.id,item]));
  if (legacy) byId.set("@principal",{id:"@principal",title:"Material principal",kind:"link",href:legacy});
  if (course.hasPractice && (admin || enrolled)) byId.set("@practica",{id:"@practica",title:"Cuaderno de prácticas",kind:"workbook"});
  const order=courseLessonOrder(orderOverride ? {...course,materialOrder:orderOverride} : course);
  const entries=order.map(id=>byId.get(id)).filter(Boolean);
  const hasVideo=entries.some(item=>item.kind==="file"?materialVideo("file",item.name):item.kind==="link" && materialVideo(item.href)?.provider==="file");
  const progress=useCourseProgress(!admin && hasVideo);
  const checkpoints=new Map((progress.items || []).filter(item=>item.courseId===course.id).map(item=>[item.materialId,item]));

  useEffect(()=>{
    if (!selected) return;
    document.getElementById(materialAnchor(selected))?.scrollIntoView({block:"start"});
  },[selected,course.id]);

  useEffect(()=>{
    if (!admin) return;
    const controller=new AbortController();
    progressRequest("/campus/aprendizaje/orden?courseId="+encodeURIComponent(course.id),{signal:controller.signal})
      .then(data=>{if (!controller.signal.aborted && Array.isArray(data.order)) setOrderOverride(previous=>previous ?? data.order);})
      .catch(()=>{});
    return ()=>controller.abort();
  },[admin,course.id]);

  async function move(item,direction) {
    try {
      const {order:next}=await progressRequest("/campus/aprendizaje/orden",{
        method:"PATCH",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({courseId:course.id,materialId:item.id,direction,expectedOrder:order})
      });
      if (!Array.isArray(next)) throw Error("El campus no ha confirmado el orden.");
      setOrderOverride(next);
      notice("Orden guardado");
      refreshOutline();
    } catch (error) {
      if (error.status===409) {
        const latest=await progressRequest("/campus/aprendizaje/orden?courseId="+encodeURIComponent(course.id));
        setOrderOverride(latest.order);
      }
      throw error;
    }
  }

  return <section className="tx-panel mg-materials">
    <div className="tx-section-head"><h2>Contenido del curso</h2>
      {admin && <div className="tx-actions">
        {entries.length>0 && <LessonGroupsEditor course={course} entries={entries} groups={groups} onSave={next=>{
          setSavedGroups(next);notice("Lecciones guardadas");refreshOutline();
        }}/>}
        <Button icon="add" onClick={()=>setEditing(true)}>Añadir contenido</Button>
      </div>}
    </div>
    {!entries.length && <p className="tx-quiet">{admin?"Publica archivos, enlaces o lecciones para este curso.":"Todavía no hay materiales publicados."}</p>}
    {progress.error && <div role="status" className="mg-progress-error">No se pudo recuperar el progreso. <button className="tx-link" onClick={progress.retry}>Reintentar</button></div>}
    {groupCourseLessons(entries,groups).map((group,groupIndex)=><div key={groupIndex} className="mg-lesson-group">
      {group.title && <h3>{group.title}</h3>}
      {group.entries.map((item,index)=><div key={item.id} id={materialAnchor(item.id)} className="mg-material-row">
      {item.kind==="text" ? <details className="mg-material-lesson" open={selected===item.id || undefined}><summary>{item.title}</summary><p>{item.text}</p></details> :
       item.kind==="workbook" ? <Link className="tx-list-row" href={txHref("practica/"+encodeURIComponent(course.id))}><Icon name="checklist"/><span><b>{item.title}</b></span><Icon name="arrow" size={16}/></Link> :
        <MaterialLink title={item.title} filename={item.kind==="file"?item.name:undefined}
          courseId={course.id} materialId={item.id} accountId={accountId} checkpoint={checkpoints.get(item.id)} tracking={!admin && progress.items!==null}
          progressLoading={progress.loading} selected={selected===item.id} from={selected===item.id?from:null}
          href={item.kind==="file"?"/api/training"+coursePath(course.id)+"/"+encodeURIComponent(item.id):materialHref(item.href)}/>}
      {admin && <div className="mg-material-tools">
        {group.entries.length>1 && ["up","down"].map((direction,i)=><button type="button" key={direction} className="tx-icon-button"
          disabled={action.busy || (i===0?index===0:index===group.entries.length-1)}
          aria-label={(i===0?"Subir ":"Bajar ")+item.title} title={i===0?"Subir posición":"Bajar posición"}
          onClick={()=>action.run(()=>move(item,direction))}><span className={i===0?"mg-up":""}><Icon name="down" size={16}/></span></button>)}
      {!item.id.startsWith("@") && <button type="button" className="tx-link" disabled={action.busy} aria-label={(item.hidden?"Mostrar ":"Ocultar ")+item.title} onClick={()=>action.run(async()=>{
        await mutate("PUT",coursePath(course.id)+"/"+encodeURIComponent(item.id),{hidden:!item.hidden});
        notice(item.hidden?"Material visible para el alumnado":"Material oculto para el alumnado");
      })}>{item.hidden?"Volver a mostrar":"Ocultar"}</button>}</div>}
      </div>)}
    </div>)}
    <ErrorBox message={action.error}/>
    {editing && <MaterialEditor course={course} mutate={mutate} notice={notice} onClose={()=>setEditing(false)}/>}
  </section>;
}
