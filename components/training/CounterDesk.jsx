"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {materialVideo} from "../../server/material-links.cjs";
import {Button,Empty,ErrorBox,Field,Icon,Intro,Modal,Search,txHref,useAction} from "./ui";
import {materialAnchor,videoTime} from "./course-progress";
import "./counter-desk.css";

const endpoint="/campus/mostrador/api";
const statusNames={published:"Vigente",draft:"Borrador",archived:"Archivado"};
const normalize=value=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
const formatDate=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeZone:"Atlantic/Canary"});
const procedurePath=id=>txHref("mostrador/"+encodeURIComponent(id));

async function request(options) {
  const res=await fetch(endpoint,{credentials:"same-origin",cache:"no-store",...options});
  const result=await res.json().catch(()=>null);
  if (!res.ok || !result) throw Object.assign(Error(result?.message || "No se pudo acceder a los procedimientos."),{status:res.status});
  return result;
}

function videoChoices(courses) {
  return courses.filter(course=>course.active!==false).map(course=>{
    const items=[];
    if (materialVideo(course.contentUrl)) items.push({id:"@principal",title:"Material principal"});
    for (const item of course.materials || []) {
      if (!item.hidden && (item.kind==="file"?materialVideo(item.id,item.name):item.kind==="link" && materialVideo(item.href))) items.push(item);
    }
    return {course,items};
  }).filter(group=>group.items.length>0);
}

function linkedVideo({courseId,materialId,seconds}) {
  const query=new URLSearchParams({material:materialId,desde:String(seconds)});
  return txHref("catalogo/"+encodeURIComponent(courseId))+"?"+query+"#"+encodeURIComponent(materialAnchor(materialId));
}

function ProcedureEditor({source,courses,onSave,onClose,onConflict}) {
  const [title,setTitle]=useState(source?.title || "");
  const [keywords,setKeywords]=useState((source?.keywords || []).join(", "));
  const [steps,setSteps]=useState(source?.steps || [""]);
  const [selection,setSelection]=useState(source?.video?JSON.stringify([source.video.courseId,source.video.materialId]):"");
  const [time,setTime]=useState(videoTime(source?.video?.seconds || 0));
  const requestId=useRef(null);
  const options=videoChoices(courses);
  const action=useAction();
  function save(event) {
    event.preventDefault();
    const status=event.nativeEvent.submitter?.value==="draft"?"draft":"published";
    action.run(async()=>{
      const tags=[...new Set(keywords.split(",").map(tag=>tag.trim()).filter(Boolean))];
      if (tags.length>20 || tags.some(tag=>tag.length>60)) throw Error("Puedes añadir hasta 20 palabras clave de 60 caracteres cada una.");
      const cleanSteps=steps.map(s=>s.trim());
      if (!title.trim() || cleanSteps.some(s=>!s)) throw Error("Completa el título y el texto de cada paso.");
      let video=null;
      if (selection) {
        const [courseId,materialId]=JSON.parse(selection);
        const stamp=/^(\d+):([0-5]\d)$/.exec(time.trim());
        if (!stamp) throw Error("Indica el minuto y el segundo del vídeo, por ejemplo 1:35.");
        const seconds=Number(stamp[1])*60+Number(stamp[2]);
        if (!Number.isSafeInteger(seconds)) throw Error("Revisa el tiempo de inicio del vídeo.");
        video={courseId,materialId,seconds};
      }
      if (!source && !requestId.current) requestId.current=newRequestId();
      const payload={id:source?.id || requestId.current,expectedVersion:source?.version,title:title.trim(),keywords:tags,steps:cleanSteps,status,video};
      const {procedure}=await request({method:source?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).catch(error=>{
        if (error.status===409) onConflict();
        throw error;
      });
      if (!procedure?.id) throw Error("No se ha podido confirmar el guardado.");
      onSave(procedure);
    });
  }
  const selectionAvailable=!selection || options.some(({course,items})=>items.some(item=>selection===JSON.stringify([course.id,item.id])));
  return <Modal title={source?"Editar procedimiento":"Nuevo procedimiento"} onClose={()=>{if (!action.busy) onClose();}}>
    <form className="tx-stack" onSubmit={save}>
      <Field label="Título"><input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} disabled={action.busy} autoFocus/></Field>
      <Field label="Palabras clave" hint="Sepáralas con comas."><input value={keywords} onChange={e=>setKeywords(e.target.value)} placeholder="Reserva, traslado, tienda de origen" disabled={action.busy}/></Field>
      <fieldset className="counter-steps-editor" disabled={action.busy}>
        <legend>Pasos del procedimiento</legend>
        {steps.map((step,i)=><div className="counter-edit-step" key={i}>
          <Field label={"Paso "+(i+1)}><textarea required maxLength={1200} rows={2} value={step} onChange={e=>setSteps(steps.map((old,j)=>j===i?e.target.value:old))}/></Field>
          {steps.length>1 && <button className="tx-icon-button" type="button" aria-label={"Quitar paso "+(i+1)} onClick={()=>setSteps(steps.filter((_,j)=>j!==i))}><Icon name="close" size={15}/></button>}
        </div>)}
        {steps.length<30 && <button type="button" className="tx-link" onClick={()=>setSteps([...steps,""])}><Icon name="add" size={15}/> Añadir paso</button>}
      </fieldset>
      {(options.length>0 || selection) && <>
        <Field label="Vídeo de apoyo"><select value={selection} onChange={e=>setSelection(e.target.value)} disabled={action.busy}>
          <option value="">Sin vídeo</option>
          {!selectionAvailable && <option value={selection}>Material anterior ya no disponible</option>}
          {options.map(({course,items})=><optgroup key={course.id} label={course.title}>{items.map(item=><option key={item.id} value={JSON.stringify([course.id,item.id])}>{item.title}</option>)}</optgroup>)}
        </select></Field>
        {selection && <Field label="Iniciar vídeo en" hint="Minutos y segundos, por ejemplo 1:35."><input required value={time} onChange={e=>setTime(e.target.value)} disabled={action.busy}/></Field>}
      </>}
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button>
        {(!source || source.status==="draft") && <Button variant="light" type="submit" value="draft" disabled={action.busy}>Guardar borrador</Button>}
        <Button type="submit" value="published" disabled={action.busy}>{source?.status==="published"?"Publicar cambios":"Publicar"}</Button>
      </div>
    </form>
  </Modal>;
}

function ProcedureSheet({procedure,admin,onEdit,onArchive}) {
  const {title,steps,version,updatedAt,video,status}=procedure;
  return <>
    <Link href={txHref("mostrador")} className="tx-back"><Icon name="back" size={16}/> Modo mostrador</Link>
    <article className="tx-panel counter-sheet">
      <header className="counter-sheet-head">
        <p className="counter-meta">{statusNames[status]} · Versión {version} · Actualizado el {formatDate.format(new Date(updatedAt))}</p>
        <h1>{title}</h1>
        {admin && <div className="tx-actions"><Button variant="light" icon="edit" onClick={onEdit}>Editar procedimiento</Button>
          {status!=="archived" && <button type="button" className="tx-link" onClick={onArchive}>Archivar</button>}</div>}
      </header>
      <ol className="counter-steps">{steps.map((step,i)=><li key={i}><span aria-hidden="true">{i+1}</span><p>{step}</p></li>)}</ol>
      {video && <Link className="tx-button light" href={linkedVideo(video)}><Icon name="play" size={16}/> Ver vídeo desde {videoTime(video.seconds)}</Link>}
    </article>
  </>;
}

export function CounterDesk({admin,data,notice,route}) {
  const router=useRouter();
  const [procedures,setProcedures]=useState(null), [error,setError]=useState(""), [attempt,setAttempt]=useState(0);
  const [query,setQuery]=useState(""), [showArchived,setShowArchived]=useState(false);
  const [editor,setEditor]=useState(null), [archive,setArchive]=useState(null);
  const action=useAction();
  useEffect(()=>{
    let active=true,controller;
    async function read() {
      controller?.abort();
      const session=controller=new AbortController();
      try {
        const result=await request({signal:session.signal});
        if (!Array.isArray(result.procedures)) throw Error("No se pudieron leer los procedimientos.");
        if (active && !session.signal.aborted) {setProcedures(result.procedures);setError("");}
      } catch(err) {if (active && !session.signal.aborted) setError(err.message);}
    }
    const onVisible=()=>{if (document.visibilityState==="visible") read();};
    read();
    document.addEventListener("visibilitychange",onVisible);
    return ()=>{active=false;controller?.abort();document.removeEventListener("visibilitychange",onVisible);};
  },[attempt,admin]);

  const words=normalize(query.trim()).split(/\s+/).filter(Boolean);
  const visible=(procedures || []).filter(p=>showArchived || p.status!=="archived");
  const list=visible.filter(p=>{
    const haystack=normalize([p.title,...p.keywords,...p.steps].join(" "));
    return words.every(word=>haystack.includes(word));
  });
  const id=route[1], selected=procedures?.find(p=>p.id===id);
  function saved(procedure) {
    setProcedures(rows=>[procedure,...(rows || []).filter(p=>p.id!==procedure.id)]);
    setAttempt(n=>n+1);
    setEditor(null);setArchive(null);
    notice(procedure.status==="published"?"Procedimiento publicado":procedure.status==="draft"?"Borrador guardado":"Procedimiento archivado");
    if (id!==procedure.id) router.push(procedurePath(procedure.id));
  }
  async function archiveProcedure() {
    const {procedure}=await request({method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({id:archive.id,expectedVersion:archive.version,status:"archived"})}).catch(error=>{
        if (error.status===409) setAttempt(n=>n+1);
        throw error;
      });
    if (!procedure?.id) throw Error("No se ha podido confirmar el archivo.");
    saved(procedure);
  }
  if (error) return <div className="tx-panel"><ErrorBox message={error}/><Button onClick={()=>{setError("");setAttempt(n=>n+1);}}>Reintentar</Button></div>;
  if (!procedures) return <div className="tx-loading" role="status"><span/>Cargando procedimientos.</div>;
  if (id && (!selected || route.length>2)) return <Empty title="Procedimiento no disponible"><Link className="tx-link" href={txHref("mostrador")}>Volver al mostrador</Link></Empty>;
  return <div className="counter-desk">
    {selected ? <ProcedureSheet procedure={selected} admin={admin} onEdit={()=>setEditor({source:selected})} onArchive={()=>setArchive(selected)}/> : <>
      <Intro title="Modo mostrador" description="Busca el procedimiento que necesitas consultar en tienda."
        action={admin && <Button icon="add" onClick={()=>setEditor({source:null})}>Nuevo procedimiento</Button>}/>
      <section className="tx-panel counter-directory" aria-label="Procedimientos">
        <div className="counter-filters">
          <Search value={query} onChange={setQuery} placeholder="Buscar procedimiento"/>
          {admin && <label className="tx-check"><input type="checkbox" checked={showArchived} onChange={e=>setShowArchived(e.target.checked)}/> Incluir archivados</label>}
        </div>
        {list.length>0 ? <ul className="counter-list">
          {list.map(p=><li key={p.id}><Link href={procedurePath(p.id)}>
            <i aria-hidden="true"><Icon name="checklist" size={20}/></i>
            <div><strong>{p.title}</strong><small>{admin && p.status!=="published"?statusNames[p.status]+" · ":""}{p.steps.length} {p.steps.length===1?"paso":"pasos"} · Versión {p.version}</small></div>
            <Icon name="chevron" size={18}/></Link></li>)}
        </ul> : <Empty title={query?"Ningún procedimiento coincide con la búsqueda":admin?"Aún no hay procedimientos en esta vista":"Todavía no hay procedimientos publicados"}>
          {query && <button className="tx-link" type="button" onClick={()=>setQuery("")}>Quitar búsqueda</button>}
        </Empty>}
      </section>
    </>}
    {editor && admin && <ProcedureEditor source={editor.source} courses={data.courses} onClose={()=>setEditor(null)} onSave={saved} onConflict={()=>setAttempt(n=>n+1)}/>}
    {archive && admin && <Modal title="Archivar procedimiento" subtitle={archive.title} onClose={()=>{if (!action.busy) setArchive(null);}}>
      <p>La ficha dejará de aparecer en las búsquedas del alumnado. Podrás volver a publicarla desde los archivados.</p>
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" disabled={action.busy} onClick={()=>setArchive(null)}>Cancelar</Button>
        <Button disabled={action.busy} onClick={()=>action.run(archiveProcedure)}>Archivar procedimiento</Button></div>
    </Modal>}
  </div>;
}
