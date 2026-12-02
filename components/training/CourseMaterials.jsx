"use client";

import { useState } from "react";
import { materialHref, materialVideo } from "../../server/material-links.cjs";
import { Button, ErrorBox, Field, Icon, Modal, useAction } from "./ui";
import {CourseVideo} from "./CourseVideo";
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

function MaterialLink({href,title,filename}) {
  const video=materialVideo(href,filename);
  if (video) return <CourseVideo key={href} href={href} title={title} video={video}/>;
  return <a className="tx-list-row" href={href} target="_blank" rel="noreferrer">
    <Icon name={filename?"catalogo":"external"}/><span><b>{title}</b><small>{filename || labels.link}</small></span><Icon name="arrow" size={16}/>
  </a>;
}

export function CourseMaterials({course,admin,mutate,notice}) {
  const [editing,setEditing]=useState(false);
  const action=useAction();
  const legacy=materialHref(course.contentUrl);
  const items=course.materials || [];
  return <section className="tx-panel mg-materials">
    <div className="tx-section-head"><h2>Contenido del curso</h2>
      {admin && <Button icon="add" onClick={()=>setEditing(true)}>Añadir contenido</Button>}
    </div>
    {!items.length && !legacy && <p className="tx-quiet">{admin?"Publica archivos, enlaces o lecciones para este curso.":"Todavía no hay materiales publicados."}</p>}
    {legacy && <div className="mg-material-row"><MaterialLink href={legacy} title="Material principal"/></div>}
    {items.map(item=><div key={item.id} className="mg-material-row">
      {item.kind==="text" ? <details className="mg-material-lesson"><summary>{item.title}</summary><p>{item.text}</p></details> :
        <MaterialLink title={item.title} filename={item.kind==="file"?item.name:undefined}
          href={item.kind==="file"?"/api/training"+coursePath(course.id)+"/"+encodeURIComponent(item.id):materialHref(item.href)}/>}
      {admin && <button type="button" className="tx-link" disabled={action.busy} aria-label={(item.hidden?"Mostrar ":"Ocultar ")+item.title} onClick={()=>action.run(async()=>{
        await mutate("PUT",coursePath(course.id)+"/"+encodeURIComponent(item.id),{hidden:!item.hidden});
        notice(item.hidden?"Material visible para el alumnado":"Material oculto para el alumnado");
      })}>{item.hidden?"Volver a mostrar":"Ocultar"}</button>}
    </div>)}
    <ErrorBox message={action.error}/>
    {editing && <MaterialEditor course={course} mutate={mutate} notice={notice} onClose={()=>setEditing(false)}/>}
  </section>;
}
