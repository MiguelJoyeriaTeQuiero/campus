"use client";

import Link from "next/link";
import {useEffect,useId,useMemo,useRef,useState} from "react";
import {Icon,Intro,Modal,txHref} from "./ui";
import {progressRequest} from "./course-progress";
import {useGuideProgress} from "./use-guide-progress";
import {indexGuide,searchGuide} from "./guide-search.mjs";
import "./guide.css";

const chapterIcons=["personas","store","clock","gem","checklist","layers","gem","search","edit","gem","solicitudes","layers","catalogo"];
const hrefFor=entry=>txHref("guia/"+entry.chapter.id+"/"+entry.id);
const chapterHref=chapter=>txHref("guia/"+chapter.id);
function filterSuffix(query,savedOnly) {
  const params=new URLSearchParams();
  if(query) params.set("buscar",query);
  if(savedOnly) params.set("guardadas","1");
  return params.size?"?"+params.toString():"";
}

function Bookmark({filled=false}) {
  return <svg aria-hidden="true" width="17" height="19" viewBox="0 0 24 24" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M6 4h12v17l-6-4-6 4z"/></svg>;
}

function MarksNotice({marks}) {
  return marks.error?<div className="gd-status" role="status">{marks.error} <button type="button" className="tx-link gd-text-link" onClick={marks.retry}>Reintentar</button></div>:null;
}

function PracticeCase({entry,onAnother,showLink=false,suffix="",inline=false}) {
  const [picked,setPicked]=useState(null);
  const promptId=useId();
  const test=entry.topic.case;
  const correct=picked===test.correct;
  return <section className={inline?"gd-case gd-inline-case":"tx-panel gd-case"} aria-labelledby={promptId}>
    <span className="tx-kicker gd-kicker">Caso de tienda</span>
    <h2 id={promptId}>{test.question}</h2>
    <div className="gd-options" role="group" aria-labelledby={promptId}>
      {test.options.map((option,i)=><button type="button" key={option} className="gd-option" aria-pressed={picked===i}
        onClick={()=>setPicked(i)}><span aria-hidden="true">{String.fromCharCode(65+i)}</span>{option}</button>)}
    </div>
    {picked!==null && <div className="gd-feedback" data-correct={correct} role="status">
      <strong>{correct?"Así lo recoge la guía.":"Puedes probar otra respuesta."}</strong><p>{test.why}</p>
    </div>}
    {(showLink || onAnother) && <div className="gd-case-actions">
      {showLink && <Link className="tx-link gd-text-link" href={hrefFor(entry)+suffix}>Leer esta ficha <Icon name="arrow" size={14}/></Link>}
      {onAnother && <button type="button" className="tx-link gd-text-link" onClick={onAnother}>Otro caso</button>}
    </div>}
  </section>;
}

function ProgressCard({marks,entries}) {
  const total=entries.length;
  const done=entries.filter(item=>marks.read.includes(item.id)).length;
  return <section className="tx-panel gd-progress"><h2>Mi lectura</h2>
    <progress aria-label="Fichas marcadas como leídas" max={total} value={done}/>
    <p>{marks.loading?"Recuperando tu progreso…":marks.error && !done?"No se pudo confirmar tu progreso.":done+" de "+total+" fichas leídas"}</p>
  </section>;
}

function ClaspAtlas({plates,entries,suffix}) {
  const [selected,setSelected]=useState(0);
  const available=entries.filter(item=>plates?.[item.id]);
  const entry=available[selected] || available[0];
  if(!entry) return null;
  const plate=plates[entry.id];
  return <section className="tx-panel gd-atlas" id="gd-atlas">
    <h2>Atlas de cierres</h2><label>¿Qué piezas quieres comparar?
      <select value={entry.id} onChange={event=>setSelected(available.findIndex(item=>item.id===event.target.value))}>
        {available.map(item=><option key={item.id} value={item.id}>{item.topic.title}</option>)}
      </select></label>
    <img src={plate.src} width={plate.width} height={plate.height} alt={plate.alt} loading="lazy"/>
    <Link href={hrefFor(entry)+suffix} className="tx-link gd-text-link">Ver en detalle <Icon name="arrow" size={15}/></Link>
  </section>;
}

function GuideIndex({chapters,entries,plates,marks,query,setQuery,savedOnly,setSavedOnly,clearFilters}) {
  const [caseIndex,setCaseIndex]=useState(0);
  const cases=entries.filter(item=>item.topic.case);
  const practice=cases[caseIndex%cases.length];
  const next=entries.find(item=>!marks.read.includes(item.id)) || entries[0];
  const searching=Boolean(query.trim());
  const suffix=filterSuffix(query,savedOnly);
  const filtered=searchGuide(savedOnly?entries.filter(item=>marks.saved.includes(item.id)):entries,query);
  const savedCount=entries.filter(e=>marks.saved.includes(e.id)).length;
  const startLabel=marks.read.includes(next.id)?"Volver a leer":marks.read.length?"Continuar mi lectura":"Empezar a leer";
  const searchInput=useRef(null);
  return <>
    <Intro eyebrow="Manual de tienda" title="Guía Te Quiero" description="Consulta los procedimientos de tienda y aprende a reconocer piezas y cierres."
      action={<div className="gd-hero-links"><Link className="tx-button gd-primary" href={hrefFor(next)+suffix}>{startLabel} <Icon name="arrow" size={17}/></Link>
        {Object.keys(plates || {}).length>0 && <a className="tx-button light gd-hero-secondary" href="#gd-atlas">Ver el atlas de cierres</a>}</div>}/>
    <div className="gd-body"><section className="tx-panel gd-index" aria-labelledby="gd-index-title">
      <div className="tx-section-head gd-section-head"><h2 id="gd-index-title">Capítulos</h2><span className="gd-count">{entries.length} fichas</span></div>
      <label className="tx-search gd-search"><Icon name="search" size={18}/><input ref={searchInput} type="search" value={query} aria-label="Buscar en la Guía Te Quiero"
        placeholder="Busca un gesto, una pieza o un trámite" onChange={event=>setQuery(event.target.value)}/>
        {query && <button type="button" aria-label="Borrar búsqueda" onClick={()=>{setQuery("");searchInput.current?.focus();}}><Icon name="close" size={16}/></button>}
      </label>
      <div className="gd-tabs" role="group" aria-label="Ver fichas de la guía">
        <button type="button" aria-pressed={!savedOnly} onClick={()=>setSavedOnly(false)}>Toda la guía</button>
        <button type="button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(true)}><Bookmark filled={savedOnly}/> Guardadas{savedCount>0?" ("+savedCount+")":""}</button>
      </div>
      {savedOnly||searching?<><p className="gd-result-count" role="status">{filtered.length} {filtered.length===1?"ficha":"fichas"}{savedOnly?(filtered.length===1?" guardada":" guardadas"):""}{searching?" para «"+query.trim()+"»":""}</p>
        {filtered.length?<ul className="gd-results">{filtered.map(entry=><li key={entry.id}><Link className="gd-result" href={hrefFor(entry)+suffix}>
          <div><small>{entry.chapter.title}</small><strong>{entry.topic.title}</strong><p>{entry.topic.lead}</p></div><Icon name="arrow" size={17}/>
        </Link></li>)}</ul>:
        <div className="gd-empty"><strong>{savedOnly && !query?"Aquí tendrás tus fichas de consulta.":"No encontramos esa ficha."}</strong>
          <p>{savedOnly && !query?"Abre una ficha y pulsa «Guardar ficha» para tenerla a mano.":"Prueba con el nombre de la operación, la pieza o una palabra más corta."}</p>
          <button type="button" className="tx-link gd-text-link" onClick={clearFilters}>Ver los capítulos</button></div>}
      </>:<ol className="gd-chapters">{chapters.map((chapter,i)=><li key={chapter.id}><Link className="gd-chapter-link" href={chapterHref(chapter)+suffix}>
        <span className="learn-icon gd-chapter-icon" aria-hidden="true"><Icon name={chapterIcons[i] || "catalogo"} size={18}/></span>
        <div><strong>{chapter.title}</strong><small>{chapter.summary}</small></div><Icon name="chevron" size={16}/>
      </Link></li>)}</ol>}
    </section>
    <aside className="gd-aside">
      {practice && <PracticeCase key={practice.id} entry={practice} suffix={suffix} showLink onAnother={cases.length>1?()=>setCaseIndex(i=>i+1):null}/>}
      <ClaspAtlas {...{plates,entries,suffix}}/>
      <ProgressCard marks={marks} entries={entries}/><MarksNotice marks={marks}/>
    </aside></div>
  </>;
}

function Contents({entry,entries,marks,suffix}) {
  const ref=useRef(null);
  useEffect(()=>{
    const media=window.matchMedia("(min-width: 860px)");
    function sync(){if(ref.current) ref.current.open=media.matches;}
    sync();
    media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[]);
  return <aside className="tx-panel gd-toc"><details ref={ref}><summary><span><Icon name="catalogo" size={18}/> En este capítulo</span><Icon name="down" size={15}/></summary>
    <nav aria-label={"Fichas de "+entry.chapter.title}>{entries.filter(e=>e.chapter.id===entry.chapter.id).map(item=><Link key={item.id} href={hrefFor(item)+suffix} aria-current={item.id===entry.id?"page":undefined}>
      <span>{item.topic.title}</span>{marks.read.includes(item.id) && <span aria-label="Leída"><Icon name="check" size={15}/></span>}
    </Link>)}</nav></details></aside>;
}

function Illustration({plate}) {
  const [open,setOpen]=useState(false);
  const [zoom,setZoom]=useState(false);
  const trigger=useRef(null);
  function close() {
    setOpen(false);
    setZoom(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  return <figure className="gd-plate">
    <button ref={trigger} type="button" className="gd-plate-open" aria-label={"Ampliar foto. "+plate.alt} onClick={()=>setOpen(true)}>
      <img src={plate.src} alt={plate.alt} width={plate.width} height={plate.height}/>
      <span><Icon name="search" size={15}/> Ampliar foto</span>
    </button>
    <figcaption>{plate.caption}</figcaption>
    {open && <Modal title="Detalle de las piezas" onClose={close}><div className="gd-plate-expanded">
      <div className="gd-plate-scroll" tabIndex={zoom?0:undefined} aria-label={zoom?"Fotografía ampliada. Desplázate para ver las tres piezas.":undefined}>
        <img src={plate.src} alt={plate.alt} width={plate.width} height={plate.height} data-zoom={zoom}/>
      </div>
      <button type="button" className="tx-button light gd-button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?"Ajustar a la pantalla":"Acercar las piezas"}</button>
      <p>{plate.caption}</p></div></Modal>}
  </figure>;
}

function Reader({entry,entries,marks,plate,suffix}) {
  const {topic,chapter}=entry;
  const position=entries.findIndex(item=>item.id===entry.id);
  const next=entries[position+1];
  const previous=entries[position-1];
  const saved=marks.saved.includes(entry.id),read=marks.read.includes(entry.id);
  const locked=marks.pending || marks.loading;
  return <>
    <Link href={txHref("guia")+suffix} className="tx-back gd-back"><Icon name="back" size={16}/> Volver a la guía</Link>
    <div className="gd-reader">
      <Contents entry={entry} entries={entries} marks={marks} suffix={suffix}/>
      <article className="tx-panel gd-article">
        <header className="gd-article-head">
          <span className="tx-kicker gd-kicker">{chapter.title}</span>
          <h1>{topic.title}</h1><p>{topic.lead}</p>
          <div className="gd-tools"><span className="gd-page">Ficha {entry.topicIndex+1} de {chapter.topics.length} · {/^\d+$/.test(topic.pages)?"Pág. ":"Págs. "}{topic.pages} del manual</span>
            <button type="button" className="tx-button light gd-button" aria-pressed={saved} disabled={locked} onClick={()=>marks.toggleSaved(entry.id)}>
              <Bookmark filled={saved}/>{saved?"Ficha guardada":"Guardar ficha"}</button></div>
        </header>
        {plate && <Illustration plate={plate}/>}
        <ol className="gd-steps" aria-label="Puntos de la ficha">{topic.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
        {topic.tip && <div className="gd-tip"><Icon name="info" size={19}/><div><strong>Ten en cuenta</strong><p>{topic.tip}</p></div></div>}
        {topic.case && <PracticeCase key={entry.id} entry={entry} inline/>}
        <footer className="gd-reader-foot">
          <div className="gd-reading-controls"><button type="button" className="tx-button light gd-button" aria-pressed={read} disabled={locked}
            onClick={()=>marks.setRead(entry.id,!read)}><Icon name="check" size={16}/>{read?"Ficha leída":"Marcar como leída"}</button>
            {marks.pending && <small role="status">Guardando…</small>}</div>
          <MarksNotice marks={marks}/>
          <nav className="gd-navlinks" aria-label="Continuar por la guía">
            {previous && <Link href={hrefFor(previous)+suffix} className="tx-link gd-text-link"><Icon name="back" size={16}/> Ficha anterior</Link>}
            <Link href={(next?hrefFor(next):txHref("guia"))+suffix} className="tx-button gd-primary">{next?"Siguiente ficha":"Volver al índice"} <Icon name="arrow" size={16}/></Link>
          </nav>
        </footer>
      </article>
    </div>
  </>;
}

export function Guide({user,route}) {
  const marks=useGuideProgress(user.id);
  const [content,setContent]=useState(null),[error,setError]=useState(""),[revision,setRevision]=useState(0);
  const [query,setQuery]=useState(""),[savedOnly,setSavedOnly]=useState(false);
  const isIndex=route.length===1;
  useEffect(()=>{
    function restore() {
      const params=new URLSearchParams(window.location.search);
      setQuery((params.get("buscar") || "").slice(0,160));
      setSavedOnly(params.get("guardadas")==="1");
    }
    restore();
    window.addEventListener("popstate",restore);
    return ()=>window.removeEventListener("popstate",restore);
  },[isIndex]);
  function filter(text,only) {
    const limited=text.slice(0,160);
    setQuery(limited);setSavedOnly(only);
    window.history.replaceState(null,"",txHref("guia")+filterSuffix(limited,only));
  }
  useEffect(()=>{
    const request=new AbortController();
    setError("");
    progressRequest(txHref("guia/contenido"),{signal:request.signal}).then(result=>{
      if (result.accountId!==user.id || !Array.isArray(result.chapters) || !result.chapters.length) throw Error("No se pudo abrir la guía de esta cuenta.");
      if (!request.signal.aborted) setContent(result);
    }).catch(problem=>{if(!request.signal.aborted) setError(problem.message || "No se pudo cargar la guía.");});
    return ()=>request.abort();
  },[user.id,revision]);
  const entries=useMemo(()=>indexGuide(content?.chapters || []),[content]);
  if(error) return <div className="tq-guide gd-empty" role="alert"><p>{error}</p><button className="tx-button light gd-button" type="button" onClick={()=>setRevision(n=>n+1)}>Reintentar</button></div>;
  if(!entries.length) return <p className="tx-loading" role="status">Abriendo la Guía Te Quiero…</p>;
  const entry=entries.find(item=>item.chapter.id===route[1] && (route.length===2 || item.id===route[2]));
  return <div className="tq-guide">{isIndex?<GuideIndex chapters={content.chapters} plates={content.plates} {...{entries,marks,query,savedOnly}}
    setQuery={text=>filter(text,savedOnly)} setSavedOnly={only=>filter(query,only)} clearFilters={()=>filter("",false)}/>:
    entry && route.length<=3?<Reader key={entry.id} plate={content.plates?.[entry.id]} suffix={filterSuffix(query,savedOnly)} {...{entry,entries,marks}}/>:
    <section className="gd-empty"><h1>Ficha no disponible</h1><Link href={txHref("guia")} className="tx-link gd-text-link">Volver al índice</Link></section>}</div>;
}
