"use client";

import {Fragment,useId,useRef,useState} from "react";
import "./eye-inspection-canvas.css";

const initialView={zoom:1,x:.5,y:.5};
const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,value));
const percent=value=>(value*100)+"%";

function boundedView(zoom,x,y) {
  const edge=.5/zoom;
  return {zoom,x:clamp(x,edge,1-edge),y:clamp(y,edge,1-edge)};
}

function localPoint(client,rect) {
  return {x:(client.x-rect.left)/rect.width,y:(client.y-rect.top)/rect.height};
}

function imagePoint(view,local) {
  return {x:clamp(view.x+(local.x-.5)/view.zoom),y:clamp(view.y+(local.y-.5)/view.zoom)};
}

function projection(view,position) {
  return {left:percent(.5+(position.x-view.x)*view.zoom),top:percent(.5+(position.y-view.y)*view.zoom)};
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

function InspectionView({src,label,point,onPoint,target,readOnly}) {
  const descriptionId=useId(), frame=useRef(null);
  const [dimensions,setDimensions]=useState(null), [failed,setFailed]=useState(false);
  const [view,setView]=useState(initialView), latestView=useRef(initialView);
  const [pan,setPan]=useState(false),[cursor,setCursor]=useState(null);
  const gesture=useRef({pointers:new Map(),drag:null,pinch:null});
  const canMark=!readOnly && typeof onPoint==="function";

  function updateView(next) {
    latestView.current=next;
    setView(next);
    if (next.zoom===1) setPan(false);
  }
  function zoomBy(factor) {
    const old=latestView.current, zoom=clamp(old.zoom*factor,1,6);
    const focus=cursor || point || target;
    const visible=focus && Math.abs(focus.x-old.x)<=.5/old.zoom && Math.abs(focus.y-old.y)<=.5/old.zoom;
    updateView(boundedView(zoom,visible?focus.x:old.x,visible?focus.y:old.y));
  }
  function start(event) {
    if (!dimensions || event.button!==0) return;
    const state=gesture.current, position={x:event.clientX,y:event.clientY};
    state.pointers.set(event.pointerId,position);
    if (state.pointers.size===1) {
      state.drag={position,view:latestView.current,moved:false};
      state.pinch=null;setCursor(null);
    } else {
      state.drag=null;
      if (pan && state.pointers.size===2) {
        const [a,b]=[...state.pointers.values()], old=latestView.current;
        const center=localPoint(midpoint(a,b),frame.current.getBoundingClientRect());
        state.pinch={distance:Math.max(distance(a,b),1),view:old,image:imagePoint(old,center)};
      }
    }
    if (pan || event.pointerType!=="touch") event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const state=gesture.current;
    if (!state.pointers.has(event.pointerId)) return;
    const position={x:event.clientX,y:event.clientY};
    state.pointers.set(event.pointerId,position);
    const rect=frame.current.getBoundingClientRect();
    if (state.pinch && state.pointers.size===2) {
      const [a,b]=[...state.pointers.values()], pin=state.pinch;
      const zoom=clamp(pin.view.zoom*distance(a,b)/pin.distance,1,6);
      const center=localPoint(midpoint(a,b),rect);
      updateView(boundedView(zoom,pin.image.x-(center.x-.5)/zoom,pin.image.y-(center.y-.5)/zoom));
    } else if (state.drag) {
      const drag=state.drag;
      if (distance(position,drag.position)>5) drag.moved=true;
      if (drag.moved && drag.view.zoom>1 && (pan || event.pointerType!=="touch")) {
        updateView(boundedView(drag.view.zoom,drag.view.x-(position.x-drag.position.x)/(rect.width*drag.view.zoom),
          drag.view.y-(position.y-drag.position.y)/(rect.height*drag.view.zoom)));
      }
    }
  }
  function finish(event) {
    const state=gesture.current;
    if (!state.pointers.has(event.pointerId)) return;
    const position={x:event.clientX,y:event.clientY};
    const mark=event.type==="pointerup" && canMark && !pan && state.pointers.size===1 && state.drag
      && !state.drag.moved && distance(position,state.drag.position)<=5;
    state.pointers.delete(event.pointerId);
    state.pinch=null;
    state.drag=state.pointers.size===1?{position:[...state.pointers.values()][0],view:latestView.current,moved:true}:null;
    if (mark) {
      const local=localPoint(position,frame.current.getBoundingClientRect());
      if (local.x>=0 && local.x<=1 && local.y>=0 && local.y<=1) onPoint(imagePoint(latestView.current,local));
    }
  }
  function keyboard(event) {
    if (!dimensions || event.altKey || event.ctrlKey || event.metaKey) return;
    const old=latestView.current;
    if (event.key==="+" || event.key==="=" || event.key==="-") {
      event.preventDefault();zoomBy(event.key==="-" ? 1/1.5 : 1.5);return;
    }
    if (event.key==="Home") {event.preventDefault();setCursor(null);updateView(initialView);return;}
    if (event.key==="Escape" && pan) {event.preventDefault();setPan(false);return;}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const current=cursor || point || {x:old.x,y:old.y};
    if (canMark && !pan && (event.key==="Enter" || event.key===" ")) {
      event.preventDefault();onPoint(current);return;
    }
    if (!directions[event.key]) return;
    const [dx,dy]=directions[event.key];
    if (canMark && !pan) {
      event.preventDefault();
      const step=(event.shiftKey ? .05 : .01)/old.zoom;
      const next={x:clamp(current.x+dx*step),y:clamp(current.y+dy*step)};
      setCursor(next);
      // Move only enough to keep the keyboard cursor visible at high magnification.
      const margin=.45/old.zoom;
      updateView(boundedView(old.zoom,clamp(old.x,next.x-margin,next.x+margin),clamp(old.y,next.y-margin,next.y+margin)));
    } else if (old.zoom>1) {
      event.preventDefault();
      updateView(boundedView(old.zoom,old.x+dx*.15/old.zoom,old.y+dy*.15/old.zoom));
    }
  }
  return <section className="eye-inspection" aria-label={label || "Inspección de la pieza"}>
    <div className="eye-inspection-tools">
      <div className="eye-magnification" aria-label="Ampliación">
        <button type="button" disabled={!dimensions || view.zoom<=1} aria-label="Reducir imagen" onClick={()=>zoomBy(1/1.5)}>−</button>
        <output aria-label="Nivel de zoom">{Math.round(view.zoom*100)} %</output>
        <button type="button" disabled={!dimensions || view.zoom>=6} aria-label="Ampliar imagen" onClick={()=>zoomBy(1.5)}>+</button>
      </div>
      <button className="eye-inspection-pan" type="button" disabled={view.zoom<=1} aria-pressed={pan} onClick={()=>{setPan(!pan);setCursor(null);}}>Mover vista</button>
      {view.zoom>1 && <button type="button" onClick={()=>{updateView(initialView);setCursor(null);}}>Ver pieza completa</button>}
    </div>
    {!failed && <div className="eye-image-mat">
      <div ref={frame} className={"eye-image-window"+(pan || (!canMark && view.zoom>1)?" is-pan":"")} style={{"--eye-ratio":dimensions || 1.5,
          touchAction:pan?"none":"pan-y pinch-zoom"}}
        tabIndex={0} role={canMark?"button":"group"} aria-label={canMark?"Marcar un punto en la imagen":"Examinar la imagen"}
        aria-describedby={descriptionId} onKeyDown={keyboard} onBlur={()=>setCursor(null)}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <img src={src} alt={label || "Detalle de la pieza"} draggable={false} onError={()=>setFailed(true)}
          onLoad={event=>{const img=event.currentTarget;if(img.naturalHeight)setDimensions(img.naturalWidth/img.naturalHeight);}}
          style={{transform:"translate("+percent(.5-view.x*view.zoom)+","+percent(.5-view.y*view.zoom)+") scale("+view.zoom+")"}}/>
        {target && <span aria-hidden="true" className="eye-target-ring" style={{...projection(view,target),width:percent(2*target.rx*view.zoom),height:percent(2*target.ry*view.zoom)}}/>}
        {point && <span aria-hidden="true" className="eye-player-mark" style={projection(view,point)}/>}
        {cursor && <span aria-hidden="true" className="eye-key-cursor" style={projection(view,cursor)}/>}
      </div>
    </div>}
    {failed && <p role="alert">No se pudo cargar la imagen. <button type="button" className="tx-link" onClick={()=>{setFailed(false);setDimensions(null);}}>Volver a cargar</button></p>}
    <p className="eye-inspection-help" id={descriptionId}>{canMark ? (pan?"Arrastra la imagen para recorrerla. Desactiva «Mover vista» para marcar la pieza.":"Toca un punto para marcarlo. Con teclado, mueve la mira con las flechas y confirma con Intro.") : "Amplía la pieza para comparar los detalles. Usa las flechas o activa «Mover vista» para arrastrar."}</p>
    {canMark && <span className="eye-inspection-announcement" role="status">{(cursor || point) &&
      ((cursor?"Mira":"Marca")+" al "+Math.round((cursor || point).x*100)+" % desde la izquierda y al "+Math.round((cursor || point).y*100)+" % desde arriba.")}</span>}
    {(point || target) && <ul className="eye-mark-legend">
      {point && <li><i className="eye-legend-cross" aria-hidden="true"/>Tu marca</li>}
      {target && <li><i className="eye-legend-ring" aria-hidden="true"/>Zona del taller</li>}
    </ul>}
  </section>;
}

export function EyeInspectionCanvas(props) {
  return <Fragment key={props.readOnly?"review":"mark"}><InspectionView key={props.src} {...props}/></Fragment>;
}
