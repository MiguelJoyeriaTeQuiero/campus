"use client";

import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {Button,ErrorBox,Field,Icon,txHref} from "./ui";
import "./team-rehearsal.css";

const endpoint="/campus/ensayo/api";
const roleIcons={tienda:"store",logistica:"layers",zona:"personas"};
const roomDate=new Intl.DateTimeFormat("es-ES",{timeZone:"Atlantic/Canary",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const roleName=(room,id)=>room.roles.find(role=>role.id===id)?.label;
const nextRole=room=>room.roles[room.step]?.label;

async function request(accountId,{id,body,signal}={}) {
  const response=await fetch(endpoint+(id?"?id="+encodeURIComponent(id):""),{
    method:body?"POST":"GET",credentials:"same-origin",cache:"no-store",signal,
    ...(body && {headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,accountId})})
  });
  const result=await response.json().catch(()=>null);
  if (!response.ok || result?.accountId!==accountId) {
    throw Object.assign(Error(result?.message || "No se pudo abrir el ensayo de esta cuenta."),{status:response.status});
  }
  return result;
}

function CaseIntro({scenario,busy,onCreate}) {
  return <header className="tr-case-intro">
    <div><span className="tx-kicker">Ensayo general</span><h1>{scenario.title}</h1>
      <p>{scenario.introduction}</p>
      <Button icon="add" disabled={busy} onClick={onCreate}>Crear ensayo</Button>
      <small>Al crear el ensayo asumirás el puesto de Tienda. Otras dos personas podrán incorporarse desde su campus.</small>
    </div>
    <div className="tr-case-image"><img src="/fotos/mesa-taller.webp" alt="" />
      <div className="tr-count"><span>Hoja de recuento · TQ-4821</span><dl>
        <div><dt>En el ERP</dt><dd>6</dd></div><div><dt>En tienda</dt><dd>5</dd></div>
      </dl></div>
    </div>
  </header>;
}

function RoomList({rooms,title}) {
  if (!rooms.length) return null;
  return <section className="tx-panel tr-list"><h2>{title}</h2><ul>{rooms.map(room=><li key={room.id}>
    <Link href={txHref("ensayo/"+room.id)}><div>
      <strong>Equipo de {room.creatorName}</strong><small>{roomDate.format(new Date(room.createdAt))}
        {room.myRole && " · "+roleName(room,room.myRole)}</small></div>
      <span>{room.status==="completed"?"Ver recorrido":room.myTurn?"Es tu turno":room.myRole?"Turno de "+nextRole(room):"Ver puestos"}</span><Icon name="chevron"/>
    </Link>
  </li>)}</ul></section>;
}

function Roster({room,busy,onJoin,onLeave}) {
  const myIndex=room.roles.findIndex(role=>role.id===room.myRole);
  return <section className="tx-panel tr-roster"><h2>Equipo del ensayo</h2><ol>
    {room.roles.map((role,index)=><li key={role.id} data-current={index===room.step}>
      <i aria-hidden="true"><Icon name={roleIcons[role.id]}/></i>
      <div><strong>{role.label}</strong><small>{role.occupant || (role.occupied?"Puesto ocupado":"Puesto disponible")}{room.myRole===role.id?" · Tú":""}</small></div>
      {!room.myRole && !role.occupied && <Button variant="light" onClick={()=>onJoin(role.id)} disabled={busy}>Ocupar {role.label}</Button>}
      {index<room.step && <span className="tr-done" aria-label="Decisión entregada"><Icon name="check"/></span>}
    </li>)}
  </ol>{room.myRole && myIndex>=room.step && <button className="tx-link" disabled={busy} onClick={onLeave}>Dejar mi puesto disponible</button>}</section>;
}

function Handoff({item}) {
  if (!item) return null;
  return <div className="tr-handoff"><span><Icon name="solicitudes" size={16}/> Relevo de {item.from}</span>
    <p>{item.message}</p>{item.note && <blockquote>{item.note}</blockquote>}</div>;
}

function Decision({room,busy,onDecision}) {
  const [choice,setChoice]=useState(""),[note,setNote]=useState("");
  return <form className="tx-panel tr-decision" onSubmit={event=>{event.preventDefault();if(choice)onDecision(choice,note);}}>
    <div className="tr-station"><Icon name={roleIcons[room.myRole]}/>{roleName(room,room.myRole)} · Tu turno</div>
    <Handoff item={room.turn.incoming}/>
    <p className="tr-evidence">{room.turn.received}</p>
    <fieldset disabled={busy}><legend>{room.turn.prompt}</legend>
      {room.turn.options.map(option=><label key={option.id} className="tr-choice">
        <input type="radio" name="decision" checked={choice===option.id} onChange={()=>setChoice(option.id)}/><span>{option.label}</span>
      </label>)}
    </fieldset>
    <Field label={room.step===2?"Nota de cierre":"Nota para el siguiente turno"} hint="Opcional. El equipo podrá leerla al repasar el ensayo.">
      <textarea maxLength={260} rows={2} value={note} disabled={busy} onChange={event=>setNote(event.target.value)}/>
    </Field>
    <Button type="submit" icon={room.step===2?"check":"arrow"} disabled={busy || !choice}>
      {room.step===2?"Cerrar el ensayo":"Entregar a "+room.roles[room.step+1].label}
    </Button>
  </form>;
}

function Replay({timeline}) {
  const [index,setIndex]=useState(0);
  const event=timeline[index];
  return <section className="tx-panel tr-replay">
    <div className="tr-replay-heading"><div><span className="tr-station"><Icon name="check"/> Ensayo completado</span><h2>Rebobinar el caso</h2></div>
      <span>{index+1} de {timeline.length}</span></div>
    <div className="tr-timeline" role="group" aria-label="Turnos del ensayo">{timeline.map((item,i)=>
      <button type="button" key={item.roleId} aria-pressed={i===index} onClick={()=>setIndex(i)}><Icon name={roleIcons[item.roleId]}/>{item.roleLabel}</button>
    )}</div>
    <input className="tr-scrubber" type="range" min="0" max={timeline.length-1} step="1" value={index}
      aria-label="Recorrer las decisiones" aria-valuetext={event.roleLabel} onChange={e=>setIndex(Number(e.target.value))}/>
    <article key={event.roleId} className="tr-replay-detail" aria-live="polite">
      <h3>{event.roleLabel} <small>· {event.actorName}</small></h3>
      <Handoff item={event.incoming}/>
      <dl><div><dt>Información disponible</dt><dd>{event.received}</dd></div>
        <div><dt>Decisión</dt><dd>{event.decision}</dd></div>
        <div><dt>{index===timeline.length-1?"Mensaje de cierre":"Mensaje entregado"}</dt><dd>{event.message}</dd>
          {event.note && <dd><blockquote>{event.note}</blockquote></dd>}</div>
        <div className="tr-effect"><dt>Efecto en el caso</dt><dd>{event.effect}</dd></div></dl>
    </article>
  </section>;
}

export function TeamRehearsal({user,route,navigate}) {
  return <RehearsalScreen key={JSON.stringify([user.id,...route])} user={user} route={route} navigate={navigate}/>;
}

function RehearsalScreen({user,route,navigate}) {
  const id=route[1],invalid=route.length>2;
  const accountId=user.id;
  const [model,setModel]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false),serial=useRef(0),life=useRef(true),createId=useRef(null);
  const done=model?.room?.status==="completed";
  const read=useCallback(async(signal)=>{
    if(lock.current || invalid)return;
    const sequence=++serial.current;
    try {
      const current=await request(accountId,{id,signal});
      if(life.current && sequence===serial.current && !signal?.aborted) {setModel(current);setError("");}
    } catch(reason) {
      if(life.current && sequence===serial.current && !signal?.aborted) {
        if([401,403,404].includes(reason.status))setModel(null);
        setError(reason.message);
      }
    }
  },[accountId,id,invalid]);
  useEffect(()=>{
    life.current=true;
    return ()=>{life.current=false;serial.current++;};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    read(controller.signal);
    const refresh=()=>{if(!document.hidden)read(controller.signal);};
    const poll=done?0:window.setInterval(refresh,10000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{controller.abort();clearInterval(poll);document.removeEventListener("visibilitychange",refresh);};
  },[read,done]);

  async function send(command) {
    if(lock.current)return;
    lock.current=true;serial.current++;setBusy(true);setError("");
    try {
      const result=await request(accountId,{body:command});
      if(!life.current)return;
      if(command.action==="create"){navigate("ensayo/"+result.room.id);return;}
      setModel(result);
    } catch(reason) {
      if(!life.current)return;
      if([401,403,404].includes(reason.status))setModel(null);
      if(reason.status===409 && id) {
        const latest=await request(accountId,{id}).catch(()=>null);
        if(life.current && latest)setModel(latest);
      }
      if(life.current)setError(reason.message);
    } finally {lock.current=false;if(life.current)setBusy(false);}
  }
  const back=<Link href={txHref(id?"ensayo":"")} className="tx-back"><Icon name="back" size={16}/>{id?"Ensayo general":"Inicio"}</Link>;
  if(invalid)return <section className="tr-page">{back}<p>Este ensayo no está disponible.</p></section>;
  if(!model)return <section className="tr-page">{back}{error?<><ErrorBox message={error}/><Button onClick={()=>read()}>Volver a intentar</Button></>:<p className="tx-loading" role="status">Abriendo el ensayo.</p>}</section>;
  if(!id) {
    const mine=model.rooms.filter(room=>room.myRole || room.status==="completed");
    const others=model.rooms.filter(room=>!room.myRole && room.status!=="completed");
    return <section className="tr-page">{back}<CaseIntro scenario={model.scenario} busy={busy} onCreate={()=>{
      createId.current??=newRequestId();send({action:"create",id:createId.current});
    }}/><ErrorBox message={error}/>
      <RoomList rooms={mine} title={user.role==="admin"?"Mis ensayos y recorridos del equipo":"Mis ensayos"}/>
      <RoomList rooms={others} title="Ensayos del equipo"/>
    </section>;
  }
  const {room}=model;
  const myStep=room.roles.findIndex(role=>role.id===room.myRole);
  const awaitingSlot=!room.myRole && room.roles.some(role=>!role.occupied);
  const waitingText=awaitingSlot?"Elige un puesto disponible. Cada participante toma una decisión y entrega la información al siguiente.":
    room.myRole && myStep<room.step?"Tu decisión ya está entregada. Al cerrar el ensayo podrás recorrer lo que vio y decidió cada puesto.":
    room.myRole?"Cuando llegue tu turno, aquí verás la información que ha dejado el puesto anterior. Podrás volver desde Inicio.":
    "Los tres puestos están ocupados. Podrás repasar las decisiones cuando el equipo cierre el ensayo.";
  return <section className="tr-page">{back}
    <header className="tr-room-heading"><span className="tx-kicker">Ensayo general · Equipo de {room.creatorName}</span><h1>{room.title}</h1></header>
    <ErrorBox message={error}/>
    {done?<Replay timeline={room.timeline}/>:<div className="tr-workspace">
      {room.turn?<Decision key={room.step} room={room} busy={busy} onDecision={(choiceId,note)=>send({action:"decide",id,step:room.step,choiceId,note})}/>:
        <section className="tx-panel tr-wait"><div className="tr-station"><Icon name="clock"/> Turno {room.step+1} de 3</div>
          <h2>{awaitingSlot?"Incorpórate al equipo":"El caso está en "+nextRole(room)}</h2>
          <p>{waitingText}</p>
          <Button variant="light" disabled={busy} onClick={()=>read()}>Actualizar</Button></section>}
      <Roster room={room} busy={busy} onJoin={roleId=>send({action:"join",id,roleId})} onLeave={()=>send({action:"leave",id,roleId:room.myRole})}/>
    </div>}
  </section>;
}
