"use client";

import Link from "next/link";
import {useEffect,useId,useRef,useState} from "react";
import {progressRequest} from "./course-progress";
import {competencyNodes} from "./competency-map-data.mjs";
import {Icon,txHref} from "./ui";
import "./competency-map.css";

const initialLimit=5;

export function CompetencyMap({data,competencies=[],activitiesError,activitiesLoading=false,onRetry}) {
  const personId=data?.me?.id;
  const [snapshot,setSnapshot]=useState(null), [retry,setRetry]=useState(0);
  const [selectedId,setSelectedId]=useState(null),[expanded,setExpanded]=useState(false);
  const prefix=useId(),tabList=useRef(null);
  useEffect(()=>{
    if (!personId) return;
    const request=new AbortController();
    progressRequest("/campus/validaciones/api",{signal:request.signal}).then(result=>{
      if (!Array.isArray(result.assignments)) throw Error("No se pudieron leer las prácticas en tienda.");
      if (!request.signal.aborted) setSnapshot({personId,rows:result.assignments.filter(row=>row.personId===personId)});
    }).catch(()=>{
      if (!request.signal.aborted) setSnapshot({personId,rows:[],error:true});
    });
    return ()=>request.abort();
  },[personId,retry]);
  if (!personId) return null;
  const current=snapshot?.personId===personId?snapshot:null;
  const loading=!current || activitiesLoading;
  const nodes=competencyNodes(data,current?.rows,competencies);
  const selected=nodes.find(node=>node.id===selectedId) || nodes[0];
  const visible=expanded?nodes:nodes.slice(0,initialLimit);
  if (!expanded && selected && !visible.includes(selected)) visible[visible.length-1]=selected;
  const tabId=id=>prefix+"-competencia-"+id;
  function navigateTabs(event,index) {
    let target=index;
    switch(event.key) {
      case "ArrowUp": target=(index+visible.length-1)%visible.length; break;
      case "ArrowDown": target=(index+1)%visible.length; break;
      case "Home": target=0; break;
      case "End": target=visible.length-1; break;
      default: return;
    }
    event.preventDefault();
    setSelectedId(visible[target].id);
    tabList.current.querySelectorAll('[role="tab"]')[target]?.focus();
  }
  function reload() {
    if (activitiesError) onRetry?.();
    if (current?.error) {setSnapshot(null);setRetry(n=>n+1);}
  }
  return <section id="competencias" className="tx-panel competency-map" aria-labelledby={prefix+"-heading"}>
    <header className="competency-map-heading">
      <span className="competency-map-mark"><Icon name="camino" size={24}/></span>
      <h2 id={prefix+"-heading"}>Mi mapa de competencias</h2>
    </header>
    {(current?.error || activitiesError) && <div className="competency-map-notice" role="status">
      <span>{current?.error && activitiesError?"No se han podido cargar las actividades ni las prácticas en tienda.":current?.error?"No se han podido cargar las prácticas en tienda.":"No se han podido cargar todas tus actividades."}</span>
      <button type="button" className="tx-link" onClick={reload}>Reintentar</button>
    </div>}
    {selected ? <div className="competency-map-layout">
      <div className="competency-map-choices">
        <div ref={tabList} className="competency-map-tracks" role="tablist" aria-label="Competencias de mi expediente" aria-orientation="vertical">
          {visible.map((node,index)=><button type="button" className="competency-map-track" role="tab"
            key={node.id} id={tabId(node.id)} aria-selected={node.id===selected.id} aria-controls={prefix+"-detail"}
            tabIndex={node.id===selected.id?0:-1} onKeyDown={event=>navigateTabs(event,index)} onClick={()=>setSelectedId(node.id)}>
            <span className="competency-map-pin"><Icon name={node.icon} size={16}/></span>
            <span className="competency-map-track-copy"><strong>{node.title}</strong>
              <small>{node.evidence.length===0?"Sin evidencias":node.evidence.length===1?"1 evidencia":node.evidence.length+" evidencias"}</small></span>
            <Icon name="chevron" size={15}/>
          </button>)}
        </div>
        {nodes.length>initialLimit && <button type="button" className="tx-link competency-map-more" aria-expanded={expanded}
          onClick={()=>setExpanded(value=>!value)}>{expanded?"Ver menos competencias":"Ver todas las competencias ("+nodes.length+")"}</button>}
      </div>
      <section id={prefix+"-detail"} tabIndex={0} role="tabpanel" aria-labelledby={tabId(selected.id)} className="competency-map-detail">
        <div className="competency-map-detail-title">
          {selected.area && <p>{selected.area}</p>}<h3>{selected.title}</h3>
        </div>
        {selected.evidence.length ? <ul className="competency-map-evidence">
          {selected.evidence.map((item,index)=><li key={item.route+"-"+index}>
            <Link href={txHref(item.route)}>
              <span className="competency-map-evidence-copy"><small>{item.type}</small><strong>{item.label}</strong>{item.detail && <span>{item.detail}</span>}</span>
              <Icon name="chevron" size={16}/>
            </Link></li>)}
        </ul>:<p className="competency-map-empty">{loading?"Cargando tus evidencias.":current?.error || activitiesError?"Las evidencias aparecerán aquí cuando estén disponibles.":"Todavía no tienes evidencias registradas en esta competencia."}</p>}
        {selected.next && <div className="competency-map-next"><span>Siguiente paso</span>
          <Link className="tx-link" href={txHref(selected.next.route)}>{selected.next.label}<Icon name="arrow" size={16}/></Link>
        </div>}
      </section>
    </div> : loading ? <p role="status" className="competency-map-empty">Cargando tus evidencias.</p> : (current?.error || activitiesError) ? null :
      <div className="competency-map-empty"><p>Tus competencias aparecerán aquí cuando tengas formación asignada o completes una práctica.</p>
        <Link className="tx-link" href={txHref("camino")}>Abrir mi camino <Icon name="arrow" size={16}/></Link></div>}
  </section>;
}
