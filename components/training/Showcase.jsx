"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {ShowcaseChallenge} from "./ShowcaseChallenge";
import {ShowcaseJewelUpload} from "./ShowcaseJewelUpload";
import {ShowcaseShare} from "./ShowcaseShare";
import {ShowcaseStage} from "./ShowcaseStage";
import {canPublish,emptyComposition,isMounted,jewelForPoint,sameComposition,SHOWCASE_PIECES,validPlacement} from "./showcase-pieces";
import {publishedLabel,readShowcase,showcasePath,showroom} from "./showcase-api";
import {Button,ErrorBox,Icon,matches,Search} from "./ui";
import "./showcase.css";

const builtInTray=SHOWCASE_PIECES.map(piece=>({...piece,standId:piece.id}));

function leadJewel(composition,jewels) {
  const point=composition.pieces.find(entry=>entry.id===composition.leadId);
  return point && jewelForPoint(point,jewels);
}

function assignJewel(point,jewel) {
  const {jewelId,...stand}=point;
  return {...stand,mounted:Boolean(jewel),...(jewel && jewel.id!==point.id && {jewelId:jewel.id})};
}

function recoverDraft(key) {
  try{
    const saved=JSON.parse(sessionStorage.getItem(key));
    const layout=saved?.composition;
    if(Number.isInteger(saved?.version) && saved.version>=0 && validPlacement(layout?.pieces) &&
      (layout.leadId===null || canPublish(layout)))return saved;
  }catch{}
  return null;
}

function BackLink({home=false}) {
  return <Link className="sc-back" href={home?"/campus":showroom}><Icon name="back" size={16}/>{home?"Inicio":"Mi vitrina"}</Link>;
}

function PublicationFeed({model,onRefresh,pending}) {
  const {available,mine}=model;
  return <section className="sc-feed" id="sc-equipo">
    <div className="sc-feed-head"><h2>Vitrinas del equipo</h2><button type="button" className="sc-link" disabled={pending} onClick={onRefresh}>Actualizar</button></div>
    {!available.length ? <p className="sc-empty">Aquí aparecerán las vitrinas que tus compañeros publiquen para la prueba.</p> :
      <ul className="sc-publist">{available.map(item=><li key={item.id}><Link href={showcasePath(item.id)}>
        <span className="sc-pub-icon"><Icon name="store"/></span><span className="sc-pub-text"><strong>{item.authorName}</strong>
          <small>{item.demo?"Vitrina de muestra":publishedLabel(item.publishedAt)}</small></span><span className="sc-list-action">{item.answered?"Ver mi respuesta":"Hacer la prueba"} <Icon name="chevron" size={16}/></span>
      </Link></li>)}</ul>}
    {mine.length>0 && <><h3>Mis publicaciones</h3><ul className="sc-publist">{mine.map(item=><li key={item.id}>
      <Link href={showcasePath(item.id)}><span className="sc-pub-icon"><Icon name="layers"/></span><span className="sc-pub-text"><strong>{leadJewel(item.composition,model.jewels || [])?.label}</strong>
      <small>{publishedLabel(item.publishedAt)} · {item.stats.total} {item.stats.total===1?"respuesta":"respuestas"}</small></span><span className="sc-list-action">Ver resultados <Icon name="chevron" size={16}/></span></Link>
    </li>)}</ul></>}
  </section>;
}

function OwnerResult({model,onRefresh,pending}) {
  const {item,jewels=[]}=model,{composition,stats}=item;
  const statsPieces=composition.pieces.filter(isMounted).map(point=>({id:point.id,label:jewelForPoint(point,jewels)?.label,n:stats.counts[point.id]||0}));
  statsPieces.push({id:"none",label:"Ninguna",n:stats.none||0});
  return <section className="sc-page">
    <BackLink/><header className="sc-heading"><h1>Tu vitrina publicada</h1><p>{publishedLabel(item.publishedAt)} · Protagonista elegida · {leadJewel(composition,jewels)?.label}</p></header>
    <div className="sc-owner-grid">
      <ShowcaseStage pieces={composition.pieces} jewels={jewels} readOnly/>
      <section className="sc-panel sc-stats"><div className="sc-feed-head"><h2>Primera impresión</h2><button type="button" className="sc-link" disabled={pending} onClick={onRefresh}>Actualizar</button></div>
        {stats.total ? <><p><strong>{stats.matches} de {stats.total}</strong> {stats.total===1?"persona recordó":"personas recordaron"} primero la protagonista.</p>
        <ul>{statsPieces.map(p=><li key={p.id}><div><span>{p.label}</span><b>{p.n}</b></div><progress aria-label={p.label} value={p.n} max={stats.total}/></li>)}</ul></> :
        <p>Cuando alguien responda, aquí verás qué joya recordó primero.</p>}
      </section>
    </div>
    <div className="sc-share-box"><ShowcaseShare id={item.id} shareOrigins={model.shareOrigins}/></div>
  </section>;
}

function ShowcaseEditor({initial,accountId,admin}) {
  const storageKey="tq-showcase-draft:"+accountId;
  const [backup]=useState(()=>recoverDraft(storageKey));
  const [model,setModel]=useState(initial),[version,setVersion]=useState(initial.draft?.version || 0);
  const [stored,setStored]=useState(initial.draft?.composition || emptyComposition);
  const [composition,setComposition]=useState(backup?.composition || stored),[selected,setSelected]=useState(composition.leadId);
  const [pendingId,setPendingId]=useState(null);
  const [uploadOpen,setUploadOpen]=useState(false),[search,setSearch]=useState("");
  const [history,setHistory]=useState([]),[operation,setOperation]=useState(""),[message,setMessage]=useState("");
  const [conflict,setConflict]=useState(Boolean(backup && backup.version!==version && !sameComposition(backup.composition,stored)));
  const [error,setError]=useState(""),[recent,setRecent]=useState(null),[preview,setPreview]=useState(null);
  const locked=useRef(false),publishKey=useRef(null),previewButton=useRef(null),stage=useRef(null);
  const dirty=!sameComposition(stored,composition);
  const mountedCount=composition.pieces.filter(isMounted).length;
  const selectedPoint=composition.pieces.find(point=>point.id===selected);
  const jewels=model.jewels || [];
  const tray=[...jewels,...builtInTray];
  const selectedJewel=isMounted(selectedPoint)?jewelForPoint(selectedPoint,jewels):null;
  const visibleTray=tray.filter(piece=>matches(piece.label,search));
  const ready=canPublish(composition);
  const busy=Boolean(operation);
  useEffect(()=>{
    try {
      if(dirty)sessionStorage.setItem(storageKey,JSON.stringify({version:conflict?backup?.version ?? version:version,composition}));
      else sessionStorage.removeItem(storageKey);
    }catch{}
  },[storageKey,version,dirty,conflict,backup,composition]);
  function change(next) {
    if(locked.current || sameComposition(next,composition))return;
    setHistory(items=>[...items.slice(-29),composition]);setComposition(next);setMessage("");setRecent(null);publishKey.current=null;
  }
  function move(id,position) {change({...composition,pieces:composition.pieces.map(p=>p.id===id?{...p,...position}:p)});}
  function showStand(standId,focus) {
    const stand=stage.current?.querySelector('[data-stand-id="'+standId+'"]');
    if(focus)stand?.focus();
    else if(window.matchMedia("(max-width: 650px)").matches)stage.current?.scrollIntoView({block:"nearest"});
  }
  function choose(piece,mounted,event) {
    if(locked.current)return;
    setSelected(piece.standId);
    setPendingId(mounted?null:piece.id);
    showStand(piece.standId,event.detail===0);
  }
  function acceptUpload(jewel) {
    setModel(current=>({...current,jewels:[jewel,...(current.jewels || []).filter(piece=>piece.id!==jewel.id)]}));
    setSearch("");setUploadOpen(false);setSelected(jewel.standId);setPendingId(jewel.id);
    requestAnimationFrame(()=>showStand(jewel.standId,true));
  }
  function startDrag(event,piece) {
    event.dataTransfer.setData("application/x-tq-jewel",piece.id);
    event.dataTransfer.effectAllowed="move";
    setSelected(piece.standId);setPendingId(piece.id);
  }
  function mount(id) {
    const jewel=tray.find(piece=>piece.id===id);
    if(locked.current || !jewel)return;
    const standId=jewel.standId;
    const pieces=composition.pieces.map(point=>point.id===standId?assignJewel(point,jewel):point);
    change({leadId:composition.leadId ?? standId,pieces});
    setPendingId(null);setSelected(standId);
  }
  function removeSelected() {
    if(locked.current || !isMounted(selectedPoint))return;
    const pieces=composition.pieces.map(point=>point.id===selected?assignJewel(point,null):point);
    const leadId=composition.leadId===selected?(pieces.find(isMounted)?.id ?? null):composition.leadId;
    change({leadId,pieces});setPendingId(null);
  }
  function clearShowcase() {
    const pieces=composition.pieces.map(point=>assignJewel(point,null));
    change({leadId:null,pieces});setPendingId(null);setSelected(null);
  }
  function undo() {
    if(!history.length || locked.current)return;
    const previous=history.at(-1);
    setComposition(previous);setSelected(previous.leadId);setPendingId(null);
    setHistory(history.slice(0,-1));setMessage("");setRecent(null);publishKey.current=null;
  }
  async function run(label,action) {
    if(locked.current)return;
    locked.current=true;setOperation(label);setError("");setMessage("");
    try{await action();}
    catch(reason){setError(reason.message);if(reason.status===409)setConflict(true);}
    finally{locked.current=false;setOperation("");}
  }
  async function save(expectedVersion=version) {
    if(expectedVersion===version && !dirty && expectedVersion>0 && !conflict)return version;
    const {draft}=await readShowcase(accountId,{method:"PUT",body:{expectedVersion,composition}});
    setVersion(draft.version);setStored(draft.composition);setComposition(draft.composition);setConflict(false);
    return draft.version;
  }
  function persist() {run("save",async()=>{await save();setMessage("Borrador guardado en tu cuenta.");});}
  function resolveConflict(keepMine) {
    run("resolve",async()=>{
      const current=await readShowcase(accountId);
      if(keepMine){await save(current.draft?.version || 0);setMessage("Tu composición se ha guardado como versión actual.");}
      else{
        const latest=current.draft?.composition || emptyComposition;
        setHistory(items=>[...items,composition]);setComposition(latest);setStored(latest);
        setSelected(latest.leadId);setPendingId(null);
        setVersion(current.draft?.version || 0);setConflict(false);setMessage("Se ha cargado la versión de tu cuenta.");
      }
      setModel(current);publishKey.current=null;setRecent(null);
    });
  }
  function publish() {
    run("publish",async()=>{
      const expectedVersion=await save();
      if(!publishKey.current || publishKey.current.version!==expectedVersion)publishKey.current={version:expectedVersion,id:newRequestId()};
      const result=await readShowcase(accountId,{method:"POST",body:{action:"publish",expectedVersion,requestId:publishKey.current.id}});
      setRecent(result.item);setMessage("Vitrina publicada.");
      setModel(old=>({...old,shareOrigins:result.shareOrigins || old.shareOrigins,mine:[result.item,...old.mine.filter(p=>p.id!==result.item.id)]}));
    });
  }
  function refreshFeed(){
    run("refresh",async()=>{const fresh=await readShowcase(accountId);setModel(fresh);setMessage("Vitrinas actualizadas.");});
  }
  function exitPreview(){setPreview(null);requestAnimationFrame(()=>previewButton.current?.focus());}
  if(preview)return <ShowcaseChallenge practice={preview} jewels={jewels} accountId={accountId} onExit={exitPreview}/>;
  return <section className="sc-page">
    <div className="sc-topline"><BackLink home/><a href="#sc-equipo" className="sc-link">Vitrinas del equipo <Icon name="down" size={14}/></a></div>
    <header className="sc-heading"><h1>El escaparate de cinco segundos</h1><p>Arrastra una joya de la bandeja a su expositor o selecciónala y toca el soporte. Después, acerca o aleja los expositores.</p></header>
    <div className="sc-editor-grid">
      <div className="sc-editor-scene" ref={stage}>
        <ShowcaseStage pieces={composition.pieces} jewels={jewels} selectedId={selected} pendingId={pendingId} onSelect={setSelected} onMove={move}
          onMount={mount} onCancelMount={()=>setPendingId(null)} disabled={busy}/>
      </div>
      <aside className="sc-panel sc-inventory" aria-label="Bandeja de joyas">
        <header className="sc-tray-header"><div><h2>Bandeja de joyas</h2>
          <p role="status">{mountedCount} de {SHOWCASE_PIECES.length} expositores ocupados</p></div>
          <Button className="sc-upload-button" icon="add" disabled={busy} onClick={()=>setUploadOpen(true)}>Subir joya</Button>
        </header>
        {tray.length>8 && <Search value={search} onChange={setSearch} placeholder="Buscar joya"/>}
        <div className="sc-piece-list" role="group" aria-label="Seleccionar pieza">
          {visibleTray.map(piece=>{
            const point=composition.pieces.find(entry=>entry.id===piece.standId);
            const mounted=isMounted(point) && (point.jewelId || point.id)===piece.id;
            const active=mounted?selected===piece.standId && !pendingId:pendingId===piece.id;
            const status=mounted && composition.leadId===piece.standId?"Protagonista":mounted?"En vitrina":"En bandeja";
            return <button type="button" key={piece.id} disabled={busy} aria-pressed={active} draggable={!mounted && !busy}
              onClick={event=>choose(piece,mounted,event)} onDragStart={event=>startDrag(event,piece)} onDragEnd={()=>setPendingId(null)}>
              <span className="sc-piece-img" data-uploaded={piece.id!==piece.standId}><img src={piece.thumb || piece.src} alt="" draggable="false" loading="lazy"/></span>
              <span className="sc-piece-copy"><strong>{piece.label}</strong><small>{status}</small></span>
              <span className="sc-piece-action" aria-hidden="true"><Icon name={mounted?"check":"add"} size={15}/></span>
            </button>;
          })}
        </div>
        {!visibleTray.length && <p className="sc-empty" role="status">No hay joyas con ese nombre.</p>}
        {selectedJewel && !pendingId && <div className="sc-lead-tool" role="group" aria-label={selectedJewel.label}>
          <button type="button" aria-pressed={composition.leadId===selected} disabled={busy} onClick={()=>change({...composition,leadId:selected})}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.4l6.2-.9z"/></svg>
          <span>{composition.leadId===selected?"Pieza protagonista":"Elegir como protagonista"}</span></button>
          <button type="button" className="sc-return" disabled={busy} onClick={removeSelected}><Icon name="back" size={17}/>Devolver a la bandeja</button>
        </div>}
      </aside>
    </div>
    <div className="sc-toolbar"><div className="sc-edit-actions"><button type="button" className="sc-undo" disabled={!history.length || busy} onClick={undo}>
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5 3 10l5 5M3 10h10a7 7 0 0 1 7 7"/></svg>Deshacer</button>
      <button type="button" className="sc-undo" disabled={!mountedCount || busy} onClick={clearShowcase}>Vaciar vitrina</button></div>
      <div><Button variant="light" onClick={persist} disabled={busy || conflict || (!dirty && version>0)}>{operation==="save"?"Guardando…":"Guardar borrador"}</Button>
        <button type="button" className="tx-button sc-preview" ref={previewButton} disabled={busy || !ready} onClick={()=>setPreview(composition)}><Icon name="play" size={17}/>Probar 5 segundos</button></div>
    </div>
    {conflict && <div className="sc-conflict"><p>Hay otra versión guardada en tu cuenta. Puedes conservar tu composición o abrir esa versión.</p><div>
      <Button variant="light" disabled={Boolean(operation)} onClick={()=>resolveConflict(true)}>Guardar mi composición</Button>
      <Button variant="light" disabled={Boolean(operation)} onClick={()=>resolveConflict(false)}>Abrir la versión guardada</Button></div></div>}
    <ErrorBox message={error}/>{message && <p className="sc-notice" role="status">{message}</p>}
    <section className="sc-publish"><div><h2>Compartir con el equipo</h2><p>{ready?"Publica esta composición para que otras personas la vean cinco segundos y elijan la pieza que recuerdan.":mountedCount?"Elige la pieza protagonista para probar la vitrina o compartirla con el equipo.":"Coloca la primera joya para probar la vitrina o compartirla con el equipo."}</p></div>
      {!recent && <Button variant="light" onClick={publish} disabled={busy || conflict || !ready}>{operation==="publish"?"Publicando…":"Publicar vitrina"}</Button>}
      {recent && <Link className="tx-button light" href={showcasePath(recent.id)}>Ver resultados <Icon name="arrow" size={16}/></Link>}
      {recent && <div className="sc-share-box"><ShowcaseShare id={recent.id} shareOrigins={model.shareOrigins}/></div>}
    </section>
    <PublicationFeed model={model} onRefresh={refreshFeed} pending={Boolean(operation)}/>
    {uploadOpen && <ShowcaseJewelUpload accountId={accountId} admin={admin} onSaved={acceptUpload} onCancel={()=>setUploadOpen(false)}/>}
  </section>;
}

export function Showcase({route,user}) {
  const id=route[1],invalid=route.length>2;
  const [model,setModel]=useState(null),[error,setError]=useState(""),[retry,setRetry]=useState(0),[refreshing,setRefreshing]=useState(false);
  const controller=useRef(null);
  useEffect(()=>{
    if(invalid)return;
    const job=new AbortController();controller.current=job;
    setModel(null);setError("");
    readShowcase(user.id,{id,signal:job.signal}).then(result=>{if(!job.signal.aborted)setModel(result);})
      .catch(reason=>{if(!job.signal.aborted)setError(reason.message);});
    return ()=>job.abort();
  },[id,user.id,retry,invalid]);
  async function update(){
    if(refreshing)return;
    const signal=controller.current?.signal;
    setRefreshing(true);setError("");
    try{const updated=await readShowcase(user.id,{id,signal});if(!signal?.aborted)setModel(updated);}
    catch(reason){if(!signal?.aborted)setError(reason.message);}
    finally{if(!signal?.aborted)setRefreshing(false);}
  }
  if(invalid)return <div className="sc-page"><BackLink/><p>Esta vitrina no está disponible.</p></div>;
  if(!model && !error)return <p className="tx-loading" role="status"><span/>Abriendo la vitrina…</p>;
  if(!model)return <div className="sc-page"><BackLink home={!id}/><ErrorBox message={error}/><Button onClick={()=>setRetry(n=>n+1)}>Volver a intentar</Button></div>;
  if(!id)return <ShowcaseEditor key={user.id} initial={model} accountId={user.id} admin={user.role==="admin"}/>;
  if(model.state==="owner")return <><ErrorBox message={error}/><OwnerResult model={model} onRefresh={update} pending={refreshing}/></>;
  return <ShowcaseChallenge initial={model} accountId={user.id}/>;
}
