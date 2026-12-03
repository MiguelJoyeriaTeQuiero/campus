"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {Button,ErrorBox,Icon,txHref} from "./ui";
import "./role-shift.css";

export function RoleShiftInvite() {
  return <Link className="rs-invite" href={txHref("turno")}>
    <span className="rs-invite-icon"><Icon name="camino" size={24}/></span>
    <span><strong>Prueba tu próximo puesto</strong><small>Vive un turno de tienda o de logística y descubre cómo tomarías sus decisiones.</small></span>
    <Icon name="arrow"/>
  </Link>;
}

const localDate=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeZone:"Atlantic/Canary"});

async function request(accountId,{id,body,signal}={}) {
  const response=await fetch(txHref("turno/api")+(id?"?id="+encodeURIComponent(id):""),{
    method:body?"POST":"GET",credentials:"same-origin",cache:"no-store",signal,
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,accountId})})
  });
  const result=await response.json().catch(()=>({}));
  if (!response.ok) throw Object.assign(Error(result.message||"No se pudo abrir el turno."),{status:response.status});
  if (result.accountId!==accountId) throw Error("Ha cambiado la cuenta activa. Vuelve a abrir el campus.");
  return result;
}

function Back({overview=false,admin=false}) {
  return <Link href={txHref(overview?"camino":"turno")} className="tx-link rs-back">
    <Icon name="back" size={16}/>{overview?(admin?"Itinerarios":"Mi camino"):"Todos los turnos"}
  </Link>;
}

function RoleOverview({roles,history,onStart,busy,admin}) {
  return <>
    <Back overview admin={admin}/>
    <header className="rs-intro">
      <h1>Prueba tu próximo puesto</h1>
      <p>Elige un puesto y toma tres decisiones durante un turno simulado. Al terminar podrás revisar qué cambió con cada elección.</p>
    </header>
    <div className="rs-roles">{roles.map(role=>{
      const resume=role.latest && !role.latest.completedAt;
      return <article className="rs-role" key={role.id}>
        <div className="rs-image"><img src={role.photo} alt=""/></div>
        <div className="rs-role-body">
          <span className="rs-meta"><Icon name={role.icon} size={16}/>{role.setting}</span>
          <h2>{role.title}</h2><p>{role.description}</p>
          {resume && <small className="rs-saved">Guardado · Decisión {role.latest.progress+1} de {role.total}</small>}
          <Button icon={resume?"arrow":"play"} disabled={busy} onClick={()=>onStart(role)}>{resume?"Retomar turno":role.latest?"Repetir turno":"Empezar turno"}</Button>
        </div>
      </article>;
    })}</div>
    {history.length>0 && <section className="rs-history"><h2>Mis turnos completados</h2><ul>{history.map(item=><li key={item.id}>
      <Link href={txHref("turno/"+item.id)}><span><strong>{item.title}</strong><small>{localDate.format(new Date(item.completedAt))}</small></span><span className="rs-history-action">Ver decisiones <Icon name="chevron" size={16}/></span></Link>
    </li>)}</ul></section>}
  </>;
}

function Timeline({times,progress}) {
  return <ol className="rs-timeline" aria-label="Momentos del turno">{times.map((time,i)=><li key={time} aria-current={i===progress?"step":undefined} className={i<progress?"rs-done":""}>
    <span className="rs-rail"/><span>{time}</span>
    <span className="rs-sr">{i<progress?"Completado":i===progress?"En curso":"Pendiente"}</span>
  </li>)}</ol>;
}

function Situation({attempt,onDecide,busy}) {
  const {role,current,timeline,progress,total}=attempt;
  const [selected,setSelected]=useState("");
  const heading=useRef(null);
  useEffect(()=>{
    if (progress>0) heading.current?.focus();
  },[progress]);
  return <>
    <Back/>
    <div className="rs-situation">
      <aside className="rs-shift-info">
        <span className="rs-meta"><Icon name={role.icon} size={18}/>{role.setting}</span>
        <h2>{role.title}</h2>
        <Timeline times={timeline} progress={progress}/>
        <p>Decisión {progress+1} de {total}</p>
      </aside>
      <div className="rs-scene">
        {current.context && <div className="rs-context" id="rs-previous"><Icon name="camino" size={18}/><span><strong>Tras tu decisión anterior</strong>{current.context}</span></div>}
        <h1 ref={heading} tabIndex={-1} aria-describedby={current.context?"rs-previous":undefined}>{current.title}</h1>
        <p className="rs-prompt">{current.prompt}</p>
        <form onSubmit={event=>{event.preventDefault();if(selected)onDecide(current.id,selected);}}>
          <fieldset disabled={busy} className="rs-options"><legend>¿Qué decides?</legend>
            {current.options.map(option=><label key={option.id}>
              <input type="radio" name="decision" value={option.id} checked={selected===option.id} onChange={()=>setSelected(option.id)}/><span>{option.label}</span>
            </label>)}
          </fieldset>
          <Button type="submit" icon="check" disabled={busy||!selected}>{busy?"Guardando…":"Confirmar decisión"}</Button>
        </form>
      </div>
    </div>
  </>;
}

function ShiftResult({attempt,admin}) {
  const heading=useRef(null);
  useEffect(()=>{heading.current?.focus();},[]);
  return <>
    <Back/>
    <header className="rs-result-head">
      <span className="rs-meta"><Icon name={attempt.role.icon}/>{attempt.title} · {localDate.format(new Date(attempt.completedAt))}</span>
      <h1 ref={heading} tabIndex={-1}>Tu turno, en perspectiva</h1>
      <p>Estas tres decisiones se guardan como práctica de simulación. La acreditación del puesto se valida por separado.</p>
    </header>
    <ol className="rs-decisions">{attempt.decisions.map(item=><li key={item.id}>
      <span className="rs-hour">{item.time}</span>
      <div><span className="rs-meta">{item.skill.title}</span><h2>{item.title}</h2>
        <p><strong>Tu decisión.</strong> {item.choice}</p><p><strong>Qué ocurrió.</strong> {item.outcome}</p>
        <p className="rs-tip"><Icon name={item.strong?"check":"camino"} size={16}/><span>{item.tip}</span></p>
      </div>
    </li>)}</ol>
    <section className="rs-next">
      <div><h2>Siguiente paso</h2><Link className="tx-link" href={txHref(attempt.recommendation.route)}>{admin && attempt.recommendation.route==="camino"?"Explorar itinerarios":attempt.recommendation.label}<Icon name="arrow" size={16}/></Link></div>
      <div className="rs-next-links">{!admin && <Link className="tx-button light" href={txHref("expediente#competencias")}>Ver mi mapa</Link>}
        <Link className="tx-link" href={txHref("turno")}>Explorar otros turnos <Icon name="arrow" size={16}/></Link></div>
    </section>
  </>;
}

export function RoleShift({route,user,navigate,admin}) {
  const id=route[1];
  const [model,setModel]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
  const pending=useRef(false),active=useRef(false),startId=useRef(null);
  const validRoute=route.length<=2;
  useEffect(()=>{
    if (!validRoute) return;
    const controller=new AbortController();
    active.current=true;
    setModel(null);setError("");
    request(user.id,{id,signal:controller.signal}).then(result=>{
      if (!controller.signal.aborted) setModel(result);
    }).catch(problem=>{if (!controller.signal.aborted) setError(problem.message);});
    return ()=>{active.current=false;controller.abort();};
  },[user.id,id,validRoute,reload]);

  async function save(body) {
    if (pending.current) return;
    pending.current=true;setBusy(true);setError("");
    try {
      const result=await request(user.id,{body});
      if (!active.current) return;
      if (!id) navigate("turno/"+result.attempt.id);
      else setModel(result);
    } catch (problem) {
      if (!active.current) return;
      if (problem.status===409) {
        try {
          const current=await request(user.id,{id});
          if (active.current) setModel(current);
        } catch { /* The original error still offers a retry. */ }
      }
      if (active.current) setError(problem.message||"No se pudo guardar tu decisión.");
    } finally {pending.current=false;if (active.current) setBusy(false);}
  }
  function start(role) {
    if (role.latest && !role.latest.completedAt) {navigate("turno/"+role.latest.id);return;}
    if (startId.current?.roleId!==role.id) startId.current={roleId:role.id,id:newRequestId()};
    save({action:"start",...startId.current,previousId:role.latest?.id||null});
  }
  if (!validRoute) return <div className="rs-shell"><Back/><p>Este turno no está disponible.</p></div>;
  return <div className="rs-shell">
    <ErrorBox message={error}/>
    {!model && (error?<><Back/><Button variant="light" onClick={()=>setReload(value=>value+1)}>Volver a intentar</Button></>:<p role="status">Abriendo los turnos…</p>)}
    {model?.roles && <RoleOverview roles={model.roles} history={model.history} busy={busy} onStart={start} admin={admin}/>}
    {model?.attempt && (model.attempt.completedAt?<ShiftResult attempt={model.attempt} admin={admin}/>:
      <Situation key={model.attempt.current.id} attempt={model.attempt} busy={busy} onDecide={(stepId,choiceId)=>save({action:"decide",id,stepId,choiceId})}/>)}
  </div>;
}
