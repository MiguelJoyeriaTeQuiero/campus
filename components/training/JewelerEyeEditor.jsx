"use client";

import {useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {prepareCover} from "./CourseHero";
import {EyeInspectionCanvas} from "./EyeInspectionCanvas";
import {JewelerEyeAudio} from "./JewelerEyeAudio";
import {Button,ErrorBox,Field,Icon,Intro,Modal,useAction} from "./ui";
import "./jeweler-eye-editor.css";

const endpoint="/campus/ojo-de-joyera/api";
const emptyDraft={title:"",prompt:"",views:[],target:null,explanation:"",audioUrl:null};
const defaultRadius=.075;
const statusNames={draft:"Borrador",published:"Publicado",archived:"Archivado"};

async function write(method,body) {
  const res=await fetch(endpoint,{method,credentials:"same-origin",cache:"no-store",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result=await res.json().catch(()=>null);
  if (!res.ok || !result?.item?.id) throw Object.assign(Error(result?.message || "No se pudo confirmar el guardado del caso."),{status:res.status});
  return result.item;
}

function draftFrom(item) {
  if (!item) return {...emptyDraft,views:[]};
  return {title:item.title,prompt:item.prompt,views:item.views.map(({label,alt,src})=>({label,alt,src})),
    target:item.target,explanation:item.explanation,audioUrl:item.audioUrl ?? null};
}

function Radius({axis,value,change}) {
  return <Field label={axis==="rx"?"Anchura de la zona":"Altura de la zona"}>
    <input type="range" min="0.5" max="50" step=".5" value={value*100}
      aria-valuetext={Math.round(value*200)+" % de la foto"} onChange={event=>change(Number(event.target.value)/100)}/>
  </Field>;
}

export function JewelerEyeEditor({item=null,onSaved,onCancel,user}) {
  const [draft,setDraft]=useState(()=>draftFrom(item));
  const [selected,setSelected]=useState(0),[preparing,setPreparing]=useState(false),[audioBusy,setAudioBusy]=useState(false);
  const [photoError,setPhotoError]=useState(""),[archive,setArchive]=useState(false),[conflict,setConflict]=useState(false);
  const requestId=useRef(null),copyId=useRef(null),action=useAction();
  const busy=action.busy || preparing || audioBusy;
  const view=draft.views[selected],target=draft.target?.viewIndex===selected?draft.target:null;
  const update=(key,value)=>setDraft(current=>({...current,[key]:value}));
  function setView(index,patch) {
    setDraft(current=>({...current,views:current.views.map((v,i)=>i===index?{...v,...patch}:v)}));
  }
  async function photo(event,replace) {
    const file=event.target.files?.[0];
    event.target.value="";
    if (!file) return;
    setPreparing(true);setPhotoError("");
    try {
      const src=await prepareCover(file);
      if (replace) {
        setDraft(current=>({...current,views:current.views.map((v,i)=>i===selected?{...v,src}:v),
          target:current.target?.viewIndex===selected?null:current.target}));
      } else {
        const index=draft.views.length;
        if (index>=3) throw Error("El caso ya tiene tres fotografías.");
        const next={src,label:index?"Vista "+(index+1):"Vista principal",alt:""};
        setDraft(current=>({...current,views:[...current.views,next]}));setSelected(index);
      }
    } catch (reason) {setPhotoError(reason.message || "No se pudo preparar la fotografía.");}
    finally {setPreparing(false);}
  }
  function removePhoto() {
    setDraft(current=>{
      let nextTarget=current.target;
      if (nextTarget?.viewIndex===selected) nextTarget=null;
      else if (nextTarget?.viewIndex>selected) nextTarget={...nextTarget,viewIndex:nextTarget.viewIndex-1};
      return {...current,views:current.views.filter((_,i)=>i!==selected),target:nextTarget};
    });
    setSelected(Math.max(0,selected-1));
  }
  function mark(point) {
    const previous=draft.target;
    update("target",{viewIndex:selected,x:point.x,y:point.y,rx:previous?.rx || defaultRadius,ry:previous?.ry || defaultRadius});
  }
  function save(status,copy=false) {
    if (busy) return;
    action.run(async()=>{
      const title=draft.title.trim(), prompt=draft.prompt.trim(), explanation=draft.explanation.trim();
      if (!title) throw Error("Escribe un título para guardar el caso.");
      const views=draft.views.map(v=>({...v,label:v.label.trim(),alt:v.alt.trim()}));
      if (status==="published") {
        if (!prompt || !explanation) throw Error("Completa la misión y la explicación del taller para publicar.");
        if (!views.length || !draft.target) throw Error("Añade una foto y marca sobre ella la zona que debe revisar el alumno.");
        if (views.some(v=>!v.label)) throw Error("Pon un nombre a cada vista de la pieza.");
      }
      const ref=copy?copyId:requestId;
      ref.current ??=newRequestId();
      const editing=Boolean(item && !copy);
      const payload={...draft,views,title,prompt,explanation,id:editing?item.id:ref.current,status,accountId:user?.id};
      if (editing) payload.expectedVersion=item.version;
      try {const saved=await write(editing?"PUT":"POST",payload);onSaved(saved.id);}
      catch (reason) {if (reason.status===409) setConflict(true);throw reason;}
    });
  }
  function archiveCase() {
    action.run(async()=>{
      try {
        const saved=await write("PUT",{id:item.id,status:"archived",expectedVersion:item.version,accountId:user?.id});
        onSaved(saved.id);
      } catch (reason) {setArchive(false);if(reason.status===409)setConflict(true);throw reason;}
    });
  }
  return <div className="eye-editor">
    <Intro eyebrow={item?statusNames[item.status]+" · Versión "+item.version:"Ojo de joyera"} title={item?"Editar caso":"Nuevo caso"}/>
    <form className="eye-editor-form" onSubmit={event=>{event.preventDefault();save("published");}}>
      <fieldset className="eye-editor-fields" disabled={action.busy || preparing}>
        <legend className="eye-editor-sr">Datos del caso</legend>
        <section className="tx-panel eye-editor-section">
          <h2>Misión del alumno</h2>
          <Field label="Título del caso"><input maxLength={120} value={draft.title} onChange={e=>update("title",e.target.value)} placeholder="Por ejemplo, el anillo de seis garras"/></Field>
          <Field label="Qué debe observar"><textarea rows={2} maxLength={800} value={draft.prompt} onChange={e=>update("prompt",e.target.value)} placeholder="¿Qué comprobarías antes de entregar esta pieza?"/></Field>
        </section>
        <section className="tx-panel eye-editor-section">
          <div><h2>Vistas de la pieza</h2><p className="tx-quiet">El alumno empieza por la primera fotografía. Añade otro ángulo cuando necesite examinar la pieza por un lado distinto.</p></div>
          {draft.views.length>0 && <div className="eye-view-tabs" role="group" aria-label="Fotografías del caso">{draft.views.map((v,i)=>
            <button type="button" key={i} aria-pressed={i===selected} onClick={()=>setSelected(i)}><img src={v.src} alt=""/><span>{v.label || "Vista "+(i+1)}</span></button>)}</div>}
          {view && <div className="eye-view-edit">
            <Field label="Nombre de la vista"><input maxLength={70} value={view.label} onChange={e=>setView(selected,{label:e.target.value})}/></Field>
            <Field label="Descripción accesible" hint="Describe lo que se ve desde este ángulo sin adelantar la respuesta."><input maxLength={180} value={view.alt} onChange={e=>setView(selected,{alt:e.target.value})}/></Field>
          </div>}
          <div className="eye-editor-actions">
            {draft.views.length<3 && <label className="tx-button light eye-upload"><Icon name="add" size={16}/>Añadir fotografía
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={audioBusy} onChange={e=>photo(e,false)}/></label>}
            {view && <><label className="tx-link eye-upload">Cambiar fotografía<input type="file" accept="image/jpeg,image/png,image/webp" disabled={audioBusy} onChange={e=>photo(e,true)}/></label>
              <button type="button" className="tx-link" onClick={removePhoto}>Quitar esta vista</button></>}
          </div>
          {preparing && <p role="status">Preparando fotografía.</p>}
          <ErrorBox message={photoError}/>
          {view && <div className="eye-target">
            <h3>Marca del taller</h3>
            <p className="tx-quiet">Señala el centro del detalle en la fotografía y ajusta el tamaño de la zona que se dará por válida.</p>
            <EyeInspectionCanvas key={selected} src={view.src} label={view.alt || view.label || "Fotografía de la pieza"} point={null} target={target} onPoint={mark}/>
            {target ? <div className="eye-target-tools">
              <Radius axis="rx" value={target.rx} change={rx=>update("target",{...target,rx})}/>
              <Radius axis="ry" value={target.ry} change={ry=>update("target",{...target,ry})}/>
              <button type="button" className="tx-link" onClick={()=>update("target",null)}>Quitar marca</button>
            </div> : <p className="tx-quiet">{draft.target?"La marca está en «"+draft.views[draft.target.viewIndex]?.label+"». Puedes moverla a esta vista.":"Aún no se ha marcado el detalle."}</p>}
          </div>}
        </section>
        <section className="tx-panel eye-editor-section">
          <h2>Explicación del taller</h2>
          <Field label="Qué revela el detalle" hint="El alumno podrá leer este texto después de enviar su marca."><textarea rows={4} maxLength={1800} value={draft.explanation} onChange={e=>update("explanation",e.target.value)}/></Field>
          <JewelerEyeAudio value={draft.audioUrl} onChange={src=>update("audioUrl",src)} onBusy={setAudioBusy} disabled={preparing || action.busy}/>
        </section>
      </fieldset>
      <div className="eye-editor-footer">
        <ErrorBox message={action.error}/>
        {conflict && <div className="eye-editor-conflict" role="status">
          <p>Tu edición sigue aquí. Puedes conservarla como un caso nuevo en borrador.</p>
          <Button variant="light" disabled={busy} onClick={()=>save("draft",true)}>Guardar una copia como borrador</Button>
        </div>}
        <div className="eye-editor-actions">
          <Button type="submit" disabled={busy || conflict}>{item?.status==="published"?"Publicar cambios":"Publicar caso"}</Button>
          {item?.status!=="published" && <Button variant="light" disabled={busy || conflict} onClick={()=>save("draft")}>Guardar borrador</Button>}
          <Button variant="light" disabled={busy} onClick={onCancel}>Cancelar</Button>
          {item && item.status!=="archived" && <button className="tx-link eye-archive" type="button" disabled={busy || conflict} onClick={()=>setArchive(true)}>Archivar caso</button>}
        </div>
      </div>
    </form>
    {archive && <Modal title="Archivar este caso" onClose={()=>{if(!action.busy)setArchive(false);}}>
      <p>Se archivará la última versión guardada. El caso dejará de estar disponible para el alumnado, también al escanear su código QR.</p>
      <div className="tx-form-actions"><Button variant="light" disabled={action.busy} onClick={()=>setArchive(false)}>Cancelar</Button><Button disabled={action.busy} onClick={archiveCase}>Archivar caso</Button></div>
    </Modal>}
  </div>;
}
