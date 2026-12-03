"use client";

import {useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {ShowcaseJewelSprite} from "./ShowcaseJewelSprite";
import {showroom} from "./showcase-api";
import {readJewelPhoto,prepareJewelImage} from "./showcase-jewel-photo";
import {SHOWCASE_PIECES} from "./showcase-pieces";
import {Button,ErrorBox,Field,Icon,Modal} from "./ui";
import "./showcase-jewel-upload.css";

const accept="image/jpeg,image/png,image/webp";

function PhotoPicker({camera=false,disabled,onChange,hasImage}) {
  const label=camera?"Hacer una foto":hasImage?"Cambiar foto":"Elegir foto";
  return <label className={"sc-jewel-picker tx-button light"+(camera?" sc-jewel-camera":"")}>
    {camera?<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.5" r="3.5"/></svg>:<Icon name="add" size={16}/>}
    {label}
    <input type="file" aria-label={label} accept={accept} capture={camera?"environment":undefined} disabled={disabled} onChange={onChange}/>
  </label>;
}

export function ShowcaseJewelUpload({accountId,admin,onSaved,onCancel}) {
  const [label,setLabel]=useState(""),[standId,setStandId]=useState(SHOWCASE_PIECES[0].id);
  const [image,setImage]=useState(""),[cutout,setCutout]=useState(false);
  const [job,setJob]=useState(""),[error,setError]=useState("");
  const source=useRef(null),originalImage=useRef(""),lastSubmission=useRef(null),lock=useRef(false);
  const stand=SHOWCASE_PIECES.find(piece=>piece.id===standId);
  const busy=Boolean(job);
  async function run(status,action) {
    if(lock.current)return;
    lock.current=true;setJob(status);setError("");
    try {await action();}
    catch(reason){setError(reason.message || "No se pudo completar la operación.");}
    finally {lock.current=false;setJob("");}
  }
  function chooseFile(event) {
    const file=event.target.files?.[0];
    event.target.value="";
    if(!file)return;
    run("Preparando la foto…",async()=>{
      const canvas=await readJewelPhoto(file);
      const prepared=await prepareJewelImage(canvas,false);
      source.current=canvas;originalImage.current=prepared;
      setImage(prepared);setCutout(false);
    });
  }
  function changeBackground(event) {
    const checked=event.target.checked;
    if(!checked) {
      setCutout(false);setImage(originalImage.current);setError("");return;
    }
    run("Preparando el recorte…",async()=>{
      const prepared=await prepareJewelImage(source.current,true);
      setImage(prepared);setCutout(true);
    });
  }
  function submit(event) {
    event.preventDefault();
    const name=label.trim();
    if(!image || !name) {setError("Elige una foto y escribe el nombre de la joya.");return;}
    run("Guardando la joya…",async()=>{
      const prior=lastSubmission.current;
      if(!prior || prior.image!==image || prior.label!==name || prior.standId!==standId) {
        lastSubmission.current={id:newRequestId(),image,label:name,standId};
      }
      const response=await fetch(showroom+"/api?upload=1",{
        method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"upload",accountId,...lastSubmission.current})
      });
      const result=await response.json().catch(()=>null);
      if(!response.ok || result?.accountId!==accountId || result.jewel?.id!==lastSubmission.current.id) {
        throw Error(result?.message || "No se pudo guardar la joya. Inténtalo de nuevo.");
      }
      onSaved(result.jewel);
    });
  }
  const ratio=(stand.width*1730)/(stand.height*909);
  return <Modal title="Subir una joya" subtitle={admin?"La pieza estará disponible en la bandeja de todo el equipo.":"La pieza se guardará en tu bandeja personal."} onClose={()=>{if(!lock.current)onCancel();}}>
    <form className="sc-jewel-upload" onSubmit={submit}>
      <div className="sc-jewel-upload-body">
        <figure className="sc-jewel-preview">
          <div className="sc-jewel-preview-room" role="img" aria-label={(label.trim() || (image?"Tu joya":"Expositor vacío"))+" · "+stand.standLabel}>
            <div className="sc-jewel-preview-stand" style={{aspectRatio:ratio,width:"min(75%, "+Math.round(168*ratio)+"px)"}}>
              <ShowcaseJewelSprite stand={stand} jewel={image?{id:"preview",standId,label,src:image}:null}/>
            </div>
          </div>
          <figcaption>Vista previa en el expositor</figcaption>
        </figure>
        <div className="sc-jewel-upload-fields">
          <div className="sc-jewel-photo-field">
            <strong>Foto de la joya</strong>
            <div className="sc-jewel-pickers">
              <PhotoPicker disabled={busy} onChange={chooseFile} hasImage={Boolean(image)}/>
              <PhotoPicker camera disabled={busy} onChange={chooseFile}/>
            </div>
            <small>JPG, PNG o WebP de hasta 25 MB. Un fondo liso o transparente facilita el montaje.</small>
          </div>
          {image && <label className="sc-jewel-cutout"><input type="checkbox" checked={cutout} disabled={busy} onChange={changeBackground}/>Quitar fondo liso</label>}
          <Field label="Nombre de la joya"><input name="name" value={label} onChange={event=>setLabel(event.target.value)} maxLength={80} required disabled={busy} placeholder="Por ejemplo, Alianza Alba"/></Field>
          <Field label="Expositor"><select name="stand" aria-label="Expositor" value={standId} onChange={event=>setStandId(event.target.value)} disabled={busy}>
            {SHOWCASE_PIECES.map(piece=><option key={piece.id} value={piece.id}>{piece.standLabel}</option>)}
          </select></Field>
        </div>
      </div>
      {job && <p className="sc-jewel-progress" role="status">{job}</p>}
      <ErrorBox message={error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onCancel} disabled={busy}>Cancelar</Button>
        <Button type="submit" disabled={busy || !image || !label.trim()}>Añadir a la bandeja</Button></div>
    </form>
  </Modal>;
}
