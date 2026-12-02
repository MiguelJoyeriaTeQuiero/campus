"use client";

import {useEffect,useState} from "react";
import {Button,ErrorBox,Field,Modal,useAction} from "./ui";
import "./course-cover.css";

export async function prepareCover(file) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw Error("Elige una imagen JPG, PNG o WebP.");
  if (!file.size || file.size>25*1024*1024) throw Error("La foto debe tener contenido y pesar como máximo 25 MB.");
  const url=URL.createObjectURL(file);
  try {
    const photo=new Image();
    photo.src=url;
    await photo.decode().catch(()=>{throw Error("No se pudo leer esa foto. Prueba con otra imagen.");});
    let scale=Math.min(1,1600/photo.naturalWidth,1000/photo.naturalHeight);
    const canvas=document.createElement("canvas");
    // Keep detail in wide originals, then reduce the dimensions of unusually noisy images.
    while (true) {
      canvas.width=Math.max(1,Math.round(photo.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(photo.naturalHeight*scale));
      const ctx=canvas.getContext("2d");
      if (!ctx) throw Error("No se pudo preparar la foto en este dispositivo.");
      ctx.fillStyle="#fff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(photo,0,0,canvas.width,canvas.height);
      const src=canvas.toDataURL("image/jpeg",.84);
      if (!src.startsWith("data:image/jpeg;base64,")) throw Error("No se pudo preparar la foto.");
      if (src.length<=700000) return src;
      scale*=.75;
    }
  } finally { URL.revokeObjectURL(url); }
}

function coverAppearance(src,extraClass="") {
  return {
    className:["mg-course-hero",src && "mg-with-cover",extraClass].filter(Boolean).join(" "),
    style:src ? {"--course-photo":'url("'+src+'")'} : undefined
  };
}

async function requestCover(path,options) {
  const response=await fetch(path,{credentials:"same-origin",cache:"no-store",...options});
  const data=await response.json().catch(()=>null);
  if (!response.ok || !(data?.src===null || typeof data?.src==="string")) {
    throw Error(data?.message || "No se pudo acceder a la portada del curso.");
  }
  return data.src;
}

function CoverEditor({course,src,path,onClose,onSave}) {
  const [draft,setDraft]=useState(src);
  const [progress,setProgress]=useState("");
  const action=useAction();
  function choose(event) {
    const file=event.target.files?.[0];
    event.target.value="";
    if (!file) return;
    action.run(async()=>{
      setProgress("Preparando la foto…");
      try {setDraft(await prepareCover(file));}
      finally {setProgress("");}
    });
  }
  function save() {
    action.run(async()=>{
      setProgress("Guardando la portada…");
      let saved;
      try {saved=await requestCover(path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({src:draft})});}
      finally {setProgress("");}
      onSave(saved);
    });
  }
  return <Modal title="Portada del curso" onClose={()=>{if (!action.busy) onClose();}}>
    <div className="tx-stack">
      <div {...coverAppearance(draft,"mg-cover-preview")}><strong>{course.title}</strong></div>
      <Field label="Elegir foto" hint="JPG, PNG o WebP de hasta 25 MB. Una foto horizontal encaja mejor en la cabecera.">
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={action.busy} onChange={choose}/>
      </Field>
      {draft && <button className="tx-link mg-restore-cover" type="button" disabled={action.busy} onClick={()=>action.run(()=>setDraft(null))}>Usar portada predeterminada</button>}
      {progress && <p className="tx-quiet" role="status">{progress}</p>}
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button>
        <Button onClick={save} disabled={action.busy || draft===src}>Guardar portada</Button></div>
    </div>
  </Modal>;
}

export function CourseHero({course,admin,notice,children}) {
  const [src,setSrc]=useState(null), [ready,setReady]=useState(false), [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0), [editing,setEditing]=useState(false);
  const path="/campus/cursos/"+encodeURIComponent(course.id)+"/portada";
  useEffect(()=>{
    const controller=new AbortController();
    setReady(false);
    setError("");
    requestCover(path,{signal:controller.signal}).then(value=>{
      if (!controller.signal.aborted) {setSrc(value);setReady(true);}
    }).catch(err=>{if (!controller.signal.aborted) setError(err.message);});
    return ()=>controller.abort();
  },[path,attempt]);
  return <>
    <header {...coverAppearance(src)}>
      <span className="tx-kicker">{[course.code,course.department].filter(Boolean).join(" · ")}</span>
      <h1>{course.title}</h1>
      {course.description && <p>{course.description}</p>}
      <div className="tx-actions">{children}
        {admin && <Button variant="light" disabled={!ready} onClick={()=>setEditing(true)}>{src?"Cambiar portada":"Subir portada"}</Button>}
      </div>
    </header>
    {error && <div className="mg-cover-retry"><ErrorBox message={error}/><button type="button" className="tx-link" onClick={()=>setAttempt(n=>n+1)}>Reintentar</button></div>}
    {editing && admin && <CoverEditor course={course} src={src} path={path} onClose={()=>setEditing(false)} onSave={value=>{
      setSrc(value);setEditing(false);notice(value?"Portada guardada":"Portada predeterminada restaurada");
    }}/>}
  </>;
}
