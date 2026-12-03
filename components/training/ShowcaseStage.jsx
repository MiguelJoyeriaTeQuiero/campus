"use client";

import {useEffect,useId,useRef,useState} from "react";
import catalog from "../../shared/showcase-catalog.cjs";
import {ShowcaseJewelSprite} from "./ShowcaseJewelSprite";
import "./showcase-stage.css";

const background="/materiales/escaparate/fondo.webp";
const transferType="application/x-tq-jewel";
const directions=[
  {key:"ArrowLeft",label:"Mover a la izquierda",dx:-1,dy:0,turn:180},
  {key:"ArrowRight",label:"Mover a la derecha",dx:1,dy:0,turn:0},
  {key:"ArrowUp",label:"Mover hacia el fondo",short:"Al fondo",dx:0,dy:-1,turn:270},
  {key:"ArrowDown",label:"Mover hacia el frente",short:"Al frente",dx:0,dy:1,turn:90},
];
const standsById=new Map(catalog.pieces.map(stand=>[stand.id,stand]));
const percent=n=>n*100+"%";
const samePoint=(a,b)=>a.x===b.x && a.y===b.y;

function MoveIcon({plus=false}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={plus?"M12 5v14M5 12h14":"M12 3v18M3 12h18M8.8 6.4 12 3l3.2 3.4m-6.4 11.2L12 21l3.2-3.4M6.4 8.8 3 12l3.4 3.2m11.2-6.4L21 12l-3.4 3.2"}/>
  </svg>;
}

function DirectionIcon({turn}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{transform:"rotate("+turn+"deg)"}}>
    <path d="M4 12h15m-6-6 6 6-6 6"/>
  </svg>;
}

function decodeImage(img) {
  if (typeof img.decode==="function") return img.decode();
  if (img.complete) return img.naturalWidth?Promise.resolve():Promise.reject();
  return new Promise((resolve,reject)=>{
    img.addEventListener("load",resolve,{once:true});
    img.addEventListener("error",reject,{once:true});
  });
}

export function ShowcaseStage({pieces,jewels=[],selectedId,onSelect,onMove,pendingId,onMount,onCancelMount,disabled=false,onReady,onError,readOnly=false}) {
  const frame=useRef(null), gesture=useRef(null), callbacks=useRef({onReady,onError});
  const [decoded,setDecoded]=useState(""), [failed,setFailed]=useState(""), [reload,setReload]=useState(0);
  const [preview,setPreview]=useState(null), [message,setMessage]=useState("");
  const helpId=useId();
  const selected=pieces.find(point=>point.id===selectedId);
  const findJewel=id=>standsById.get(id) || jewels.find(jewel=>jewel.id===id);
  const mountedByStand=Object.fromEntries(pieces.map(point=>[point.id,catalog.jewelForPoint(point,jewels)]));
  const pendingPiece=findJewel(pendingId), selectedPiece=standsById.get(selectedId);
  const pendingStandId=pendingPiece?.standId ?? pendingPiece?.id;
  const previousJewel=mountedByStand[pendingStandId];
  const layout=!readOnly && preview ? pieces.map(point=>point.id===preview.id?{...point,...preview}:point) : pieces;
  const missingPhoto=pieces.some(point=>catalog.isMounted(point) && !mountedByStand[point.id]);
  const imageSet=JSON.stringify([reload,...pieces.map(p=>[p.id,catalog.isMounted(p),p.jewelId,mountedByStand[p.id]?.src])]);
  const assetStatus=decoded===imageSet?"ready":failed===imageSet?"error":"loading";
  const editable=!readOnly && !disabled && assetStatus==="ready";

  useEffect(()=>{callbacks.current={onReady,onError};},[onReady,onError]);
  useEffect(()=>{
    let active=true;
    const images=Array.from(frame.current.querySelectorAll("img"));
    const loading=missingPhoto?Promise.reject():Promise.all(images.map(decodeImage));
    loading.then(()=>{
      if (active) {setDecoded(imageSet);setFailed("");}
    }).catch(()=>{
      if (!active) return;
      setFailed(imageSet);
      callbacks.current.onError?.("No se pudieron cargar las imágenes de la vitrina.");
    });
    return ()=>{active=false;};
  },[imageSet,missingPhoto]);
  useEffect(()=>{
    if (assetStatus!=="ready") return;
    let animation=requestAnimationFrame(()=>{
      animation=requestAnimationFrame(()=>callbacks.current.onReady?.());
    });
    return ()=>cancelAnimationFrame(animation);
  },[assetStatus,imageSet]);
  useEffect(()=>{
    if (pendingId || disabled) setMessage("");
    setPreview(null);
    gesture.current=null;
  },[pendingId,disabled]);

  function mount(itemId,standId) {
    const jewel=findJewel(itemId);
    if (!editable || !jewel) return;
    const compatibleId=jewel.standId ?? jewel.id;
    if (mountedByStand[compatibleId]?.id===itemId) {
      setMessage("Esta joya ya está en la vitrina.");
    } else if (compatibleId!==standId) {
      setMessage("Coloca la joya en el expositor señalado («"+standsById.get(compatibleId).standLabel+"»).");
    } else {
      setMessage("");
      onMount?.(itemId);
    }
  }
  function dragOver(event) {
    if (!editable || !event.dataTransfer.types.includes(transferType)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect="move";
  }
  function drop(event) {
    const itemId=event.dataTransfer.getData(transferType);
    if (!editable || !findJewel(itemId)) return;
    event.preventDefault();
    const target=event.target.closest("[data-stand-id]");
    mount(itemId,target?.dataset.standId);
  }
  function start(event,point) {
    if (!editable || pendingPiece || event.button!==0 || !event.isPrimary || gesture.current) return;
    onSelect?.(point.id);
    setMessage("");
    gesture.current={pointer:event.pointerId,point,prior:point,startX:event.clientX,startY:event.clientY,moved:false};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const drag=gesture.current;
    if (!editable || !drag || drag.pointer!==event.pointerId) return;
    const dx=event.clientX-drag.startX, dy=event.clientY-drag.startY;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    drag.moved=true;
    const rect=frame.current.getBoundingClientRect();
    const next={...drag.point,...catalog.boundToShelf(drag.point.id,{x:drag.point.x+dx/rect.width,y:drag.point.y+dy/rect.height})};
    if (catalog.canPlace(next,pieces)) {
      drag.prior=next;
      setPreview(next);
      setMessage("");
    } else {
      setMessage("Ese espacio está ocupado.");
    }
  }
  function finish(event,commit) {
    const drag=gesture.current;
    if (!drag || drag.pointer!==event.pointerId) return;
    gesture.current=null;
    setPreview(null);
    if (editable && commit && drag.moved && !samePoint(drag.prior,drag.point)) {
      onMove?.(drag.point.id,{x:drag.prior.x,y:drag.prior.y});
    }
  }
  function nudge(point,direction,large=false) {
    if (!editable || pendingPiece || !point || gesture.current) return;
    const step=large ? .04 : .015;
    const next=catalog.boundToShelf(point.id,{x:point.x+direction.dx*step, y:point.y+direction.dy*step});
    if (samePoint(next,point)) {setMessage("Has llegado al borde de la mesa.");return;}
    if (!catalog.canPlace({...point,...next},pieces)) {setMessage("Ese espacio está ocupado.");return;}
    setMessage("");
    onMove?.(point.id,next);
  }
  function handleKeys(event,point) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key==="Escape") {
      if (pendingPiece) {event.preventDefault();onCancelMount?.();}
      gesture.current=null;setPreview(null);setMessage("");return;
    }
    const direction=directions.find(item=>item.key===event.key);
    if (direction && !pendingPiece) {
      event.preventDefault();
      nudge(point,direction,event.shiftKey);
    }
  }
  function activate(point) {
    if (!editable) return;
    if (pendingPiece) {mount(pendingId,point.id);return;}
    setMessage("");
    onSelect?.(point.id);
  }
  function moveButton(dir) {
    return <button type="button" key={dir.key} title={dir.label} aria-label={dir.label} disabled={!editable || !selected}
      onClick={()=>nudge(selected,dir)}><DirectionIcon turn={dir.turn}/>{dir.short}</button>;
  }
  const depthY=preview && preview.id===selectedId?preview.y:selected?.y;
  const depthPercent=selected ? Math.round(100*(depthY-catalog.shelf.back)/(catalog.shelf.front-catalog.shelf.back)) : 0;
  return <div className={"sc-stage"+(readOnly?" sc-stage-static":"")}>
    <div className="sc-stage-window" ref={frame} data-assets={assetStatus} data-pending={Boolean(pendingPiece)}
      role={readOnly?"img":"group"} aria-label={readOnly?"Vitrina de joyería":"Vitrina de joyería editable"} aria-busy={assetStatus==="loading"}
      onDragOver={readOnly?undefined:dragOver} onDrop={readOnly?undefined:drop}>
      <img key={"background-"+reload} className="sc-stage-room" src={background} alt="" draggable="false"/>
      {layout.map(point=>{
        const piece=standsById.get(point.id);
        if (!piece) return null;
        const jewel=mountedByStand[point.id];
        const target=pendingStandId===point.id && jewel?.id!==pendingId;
        const size=catalog.sizeOnShelf(point.id,point.y);
        const style={left:percent(point.x),top:percent(point.y),width:percent(size.width),height:percent(size.height),zIndex:Math.round(point.y*100000)};
        const sprite=<><span className="sc-stage-shadow" aria-hidden="true"/><ShowcaseJewelSprite key={reload} stand={piece} jewel={jewel}/></>;
        if (readOnly) return <div key={point.id} className="sc-stage-piece" style={style} aria-hidden="true">{sprite}</div>;
        const label=target?(jewel?"Cambiar "+jewel.label+" por "+pendingPiece.label:"Colocar "+pendingPiece.label)+" en "+piece.standLabel
          :piece.standLabel+(jewel?" · "+jewel.label:" · vacío");
        const selectedHere=!pendingPiece && point.id===selectedId;
        return <button type="button" key={point.id} data-stand-id={point.id} data-target={target}
          className={"sc-stage-piece sc-stage-handle"+(preview?.id===point.id?" is-dragging":"")}
          style={style} aria-label={label} aria-pressed={pendingPiece?undefined:selectedHere} aria-describedby={helpId}
          disabled={disabled} aria-disabled={!editable} onFocus={()=>{if (editable && !pendingPiece) onSelect?.(point.id);}}
          onClick={()=>activate(point)} onKeyDown={e=>handleKeys(e,point)}
          onPointerDown={e=>start(e,point)} onPointerMove={move} onPointerUp={e=>finish(e,true)}
          onPointerCancel={e=>finish(e,false)} onLostPointerCapture={e=>finish(e,false)}>
          {sprite}
          {(target || selectedHere) && <span className={"sc-stage-tag"+(target?" sc-stage-tag-target":"")} aria-hidden="true"><MoveIcon plus={target}/><span>{target?(jewel?"Cambiar joya":"Colocar aquí"):piece.standLabel}</span></span>}
        </button>;
      })}
      {assetStatus==="loading" && (readOnly || !decoded) && <div className="sc-stage-loading" role="status">Preparando la vitrina…</div>}
    </div>
    {assetStatus==="error" && <div className="sc-stage-error" role="alert">
      No se pudieron cargar las imágenes de la vitrina. <button type="button" className="tx-link" onClick={()=>setReload(n=>n+1)}>Volver a cargar</button>
    </div>}
    {!readOnly && <div className="sc-position">
      {pendingPiece ? <div className="sc-mount-prompt">
        <span className="sc-mount-icon" aria-hidden="true"><MoveIcon plus/></span>
        <div><strong>{pendingPiece.label}</strong><p id={helpId}>Toca o suelta la joya en el expositor señalado.{previousJewel && previousJewel.id!==pendingId && " «"+previousJewel.label+"» volverá a la bandeja."}</p></div>
        <button type="button" className="sc-stage-cancel" onClick={()=>{setMessage("");onCancelMount?.();}} disabled={disabled}>Cancelar</button>
      </div> : <>
        <div className="sc-position-caption">
          <strong>{selectedPiece?.standLabel || "Mover un expositor"}</strong>
          <p id={helpId}>{selected ? "Arrástralo sobre la mesa o usa los controles.":"Selecciona un expositor para ajustar su posición."}</p>
        </div>
        {selected && <div className="sc-position-tools">
          <div className="sc-position-control"><span>Posición lateral</span>
            <div className="sc-position-buttons" role="group" aria-label="Posición lateral">{directions.slice(0,2).map(moveButton)}</div>
          </div>
          <div className="sc-position-control"><span>Profundidad <meter aria-label="Profundidad desde el fondo" min="0" max="100" value={depthPercent}>{depthPercent}%</meter></span>
            <div className="sc-position-buttons" role="group" aria-label="Profundidad">{directions.slice(2).map(moveButton)}</div>
          </div>
        </div>}
      </>}
      <span className="sc-position-status" role="status">{message}</span>
    </div>}
  </div>;
}
