"use client";
import { useEffect, useRef, useState } from "react";

const paths = {
  gem:"m3 9 4-5h10l4 5-9 12z M3 9h18 M9 9l3 12 3-12-3-5z",
  qr:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h4m-7 1v3h3m4-2v2",
  appearance:"M4 6h7m5 0h4M4 12h2m5 0h9M4 18h10m5 0h1 M16 6a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0 M11 12a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0 M19 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0",
  broadcast:"M5 5a10 10 0 000 14 M19 5a10 10 0 010 14 M8 8a6 6 0 000 8 M16 8a6 6 0 010 8 M12 11a1 1 0 100 2 1 1 0 000-2",
  inicio:"M3 10l9-7 9 7v10H15v-6H9v6H3z",catalogo:"M3 4c3-1 6 0 9 2 3-2 6-3 9-2v14c-3-1-6 0-9 2-3-2-6-3-9-2z M12 6v14",
  convocatorias:"M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4", personas:"M3 21v-2a6 6 0 0112 0v2 M9 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7 M16 4a3.5 3.5 0 010 7 M17 14c3 0 4 3 4 6",
  solicitudes:"M3 5h18v14H3z M3 6l9 7 9-7",camino:"M6 19h8a3 3 0 000-6H10a3 3 0 010-6h7 M5 16a2 2 0 100 4 2 2 0 000-4 M18 4a2 2 0 100 4 2 2 0 000-4",
  expediente:"M4 6h6l2 2h8v12H4z", directo:"M9 4l-5 9h6l-1 7 11-12h-7l2-4z",arrow:"M4 12h16m-6-6 6 6-6 6",chevron:"M9 5l7 7-7 7", down:"m6 9 6 6 6-6",
  add:"M12 5v14 M5 12h14",check:"m4 12 5 5L20 6", close:"M5 5l14 14 M19 5 5 19",search:"M17 17l4 4 M18 10a8 8 0 11-16 0 8 8 0 0116 0",edit:"m4 15 11-11 5 5L9 20l-6 1z M12 7l5 5",
  copy:"M8 8h12v13H8z M16 5V3H4v14h2",clock:"M12 3a9 9 0 100 18 9 9 0 000-18 M12 6v6l4 2",
  award:"m8 14-2 7 6-3 6 3-2-7 M12 2a7 7 0 100 14 7 7 0 000-14",logout:"M9 4H4v16h5 M11 12h10m-4-4 4 4-4 4",
  layers:"m3 7 9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4",info:"M12 3a9 9 0 100 18 9 9 0 000-18 M12 10v6 M12 7v.1",store:"M3 9l2-5h14l2 5 M4 9h16v11H4z M9 20v-6h6v6",
  external:"M13 4h7v7 M20 4 10 14 M9 5H4v15h15v-5",play:"m7 4 13 8-13 8z",back:"M20 12H4m6-6-6 6 6 6",menu:"M3 6h18M3 12h18M3 18h18",checklist:"m3 6 2 2 3-4 M11 7h10 m-18 8 2 2 3-4 M11 16h10"
};
export function Icon({name,size=18}) {return <svg className="tx-icon" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]||paths.info}/></svg>}
export function dateLabel(value, short = false, precision = 10) {
  if (!value) return "Por confirmar";
  if (precision === 4) return value.slice(0, 4);
  const options = precision === 7 ? {month: "long", year: "numeric"}
    : short ? {day: "numeric", month: "short"} : {day: "numeric", month: "long", year: "numeric"};
  return new Intl.DateTimeFormat("es-ES", options).format(new Date(value.slice(0, 10) + "T12:00:00"));
}
export const durationLabel = hours => hours == null ? "Duración por definir" : hours + " h";
export const formObject=(e)=>Object.fromEntries(new FormData(e.currentTarget));
export const money=(n)=>new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number(n)||0);
export const txHref=(r="")=>"/campus"+(r?"/"+r:"");
export function Intro({eyebrow,title,description,action,children}){return <header className="tx-intro"><div>{eyebrow&&<div className="tx-kicker">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action||children}</header>}
export function Button({children,icon,variant="",className="",type="button",...props}){return <button type={type} className={"tx-button "+variant+" "+className} {...props}>{icon&&<Icon name={icon} size={16}/>} {children}</button>}
export function Field({label,children,wide=false,hint}){return <label className={"tx-field "+(wide?"tx-wide":"")}><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
export function Status({children,value,tone}){const labels={planned:"Planificada",active:"En curso",closed:"Cerrada",pending:"Pendiente",approved:"Aprobada",declined:"Rechazada",accredited:"Acreditada"};return <span className={"tx-status "+(tone||value||"")}>{children||labels[value]||value}</span>}
const campusCalendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Atlantic/Canary" });
export function EnrollmentStatus({ row, edition }) {
  if (row.accredited) {
    if (row.expiresOn && row.expiresOn < campusCalendar.format(new Date())) {
      return <Status value="pending">Caducada</Status>;
    }
    return <Status value="accredited" />;
  }
  if (edition?.status === "closed") return <Status value="closed">Sin acreditar</Status>;
  if (edition?.status === "active") return <Status value="active" />;
  return <Status value="planned">Inscrita</Status>;
}
export function Empty({title,children}){return <div className="tx-empty"><strong>{title}</strong>{children&&<p>{children}</p>}</div>}
export function Modal({title,children,onClose,subtitle}){const ref=useRef(null);useEffect(()=>{const el=ref.current;if(!el.open)el.showModal();return()=>{if(el.open)el.close()};},[]);return <dialog ref={ref} className="tx-modal" aria-label={title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current){const r=ref.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}><div className="tx-modal-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button type="button" className="tx-icon-button" aria-label="Cerrar" onClick={onClose}><Icon name="close"/></button></div>{children}</dialog>}
export function useAction(){const [busy,setBusy]=useState(false),[error,setError]=useState("");const lock=useRef(false);async function run(fn){if(lock.current)return;lock.current=true;setBusy(true);setError("");try{await fn();}catch(e){setError(e.message||"No se pudo guardar el cambio.")}finally{lock.current=false;setBusy(false)}}return {busy,error,run};}
export function ErrorBox({message}){return message?<p className="tx-error" role="alert">{message}</p>:null;}
export function Search({value,onChange,placeholder}){return <label className="tx-search"><Icon name="search" size={17}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)}/></label>}
export function Metrics({items}){return <div className="tx-metrics">{items.map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>}
export const matches=(s,q)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes(String(q||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase());

