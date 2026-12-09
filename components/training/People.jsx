"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { AssignedCourses } from "./PositionPlan";
import { CareerRecord } from "./CareerRecord";
import { dateLabel as periodLabel, Button, EnrollmentStatus, Intro } from "./ui";
import "./people.css";

const stateLabels = { pending: "Pendiente", approved: "Aprobada", declined: "Rechazada" };
const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Atlantic/Canary" });
const hoursFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const clean = (value) => String(value ?? "").trim();
const normalized = (value) => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const matchesSearch = (values, value) => normalized(values.filter(Boolean).join(" ")).includes(normalized(value));
const initials = (name) => clean(name).split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();

function dateLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

function ControlIcon({ type }) {
  const paths = {
    search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    add: <path d="M12 5v14M5 12h14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m4 12 5 5L20 6" />,
    back: <path d="M19 12H5m6-6-6 6 6 6"/>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-1a7 7 0 0 1 14 0v1" /></>,
    key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8 2 2m-5 1 2 2" /></>,
    edit: <><path d="m6 15-1 4 4-1L20 7l-3-3zM14 7l3 3" /></>,
  };
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[type]}</svg>;
}

function Chip({ type = "", children }) {
  return <span className={`people-chip ${type}`}>{children}</span>;
}

function ProfileStamp({ name }) {
  return <span className="people-stamp" aria-hidden="true">{initials(name)}</span>;
}

function Dialog({ title, onClose, busy = false, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="people-dialog" aria-labelledby={id} onCancel={e => {e.preventDefault(); if (!busy) onClose();}}>
    <div className="people-dialog-head"><h2 id={id}>{title}</h2><button type="button" className="people-icon-button" aria-label="Cerrar" disabled={busy} onClick={onClose}><ControlIcon type="close"/></button></div>
    {children}
  </dialog>;
}

function Field({ label, wide, children }) {
  return <label className={wide ? "people-field wide" : "people-field"}><span>{label}</span>{children}</label>;
}

function Blank({ children }) { return <p className="people-blank">{children}</p>; }

function PersonEditor({ person, people, plan, onClose, mutate, notice, onCreated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState(person?.active !== false);
  const [email, setEmail] = useState(person?.email ?? "");
  const listPrefix = useId().replace(/:/g, "");
  const [jobId,setJobId]=useState(person?.jobId || "");
  const [level,setLevel]=useState(person?.careerLevel || "adaptation");
  const [stage,setStage]=useState(person?.managerStage || "I");
  const [started,setStarted]=useState(person?.jobStartedOn || new Date().toLocaleDateString("sv-SE",{timeZone:"Atlantic/Canary"}));
  const fields = [["department","Departamento"],["center","Centro o tienda"],["position","Puesto"],["level","Nivel profesional"],["manager","Responsable"]];
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(["name","email",...fields.map(([key]) => key)].map(key => [key, clean(form.get(key))]));
    if (!payload.name || !payload.email) { setError("Introduce el nombre y el correo de la persona."); return; }
    setBusy(true);
    try {
      if(plan){
        payload.jobId=jobId;
        payload.systemAccess=form.has("systemAccess");
        if(jobId) Object.assign(payload,{careerLevel:level,managerStage:stage,jobStartedOn:started});
      }
      const result = await mutate(person ? "PUT" : "POST", person ? `/people/${encodeURIComponent(person.id)}` : "/people", { ...payload, active });
      notice(person ? "Cambios guardados." : "Persona dada de alta.");
      onClose();
      if (!person || (active && normalized(payload.email) !== normalized(person.email))) onCreated(result?.person ?? result, payload);
    } catch (err) {
      setError(err.message || "No se pudo guardar la ficha. Revisa los datos y vuelve a intentarlo.");
    } finally { setBusy(false); }
  }
  return <Dialog title={person ? "Editar ficha" : "Alta de persona"} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="people-form-grid">
        <Field label="Nombre y apellidos" wide><input required maxLength={120} name="name" autoComplete="off" defaultValue={person?.name || ""} autoFocus /></Field>
        <Field label="Correo de acceso" wide><input required type="email" maxLength={254} name="email" autoComplete="off" value={email} onChange={event => setEmail(event.target.value)}/>
          {person && normalized(email) !== normalized(person.email) && <small>Al guardar, la dirección anterior dejará de dar acceso. Después podrás establecer la contraseña del nuevo correo.</small>}
        </Field>
        {plan && <>
          <Field label="Puesto del plan de carrera" wide><select value={jobId} onChange={e=>{
            setJobId(e.target.value);setLevel("adaptation");setStage("I");
            setStarted(new Date().toLocaleDateString("sv-SE",{timeZone:"Atlantic/Canary"}));
          }}><option value="">Sin puesto del plan</option>{plan.jobs.map(j=><option key={j.id} value={j.id}>{j.id} · {j.title}</option>)}</select></Field>
          {jobId && <>
            <Field label="Nivel reconocido"><select value={level} onChange={e=>setLevel(e.target.value)}>
              <option value="adaptation">Adaptación</option><option value="n1">N1 Consolidado</option><option value="n2">N2 Experto</option></select></Field>
            <Field label="En el puesto desde"><input type="date" required value={started} onChange={e=>setStarted(e.target.value)}/></Field>
            {jobId==="P02" && <Field label="Etapa de entrada"><select value={stage} onChange={e=>setStage(e.target.value)}><option value="I">Manager de Zona I</option><option value="II">Manager de Zona II</option></select></Field>}
          </>}
          <label className="people-check wide"><input type="checkbox" name="systemAccess" defaultChecked={person?.systemAccess===true}/>Acceso a sistemas de empresa</label>
        </>}
        {fields.filter(([key])=>!jobId || !["position","level"].includes(key)).map(([key,label]) => <Field key={key} label={label} wide={key === "manager"}><input name={key} list={listPrefix+key} maxLength={120} autoComplete="off" defaultValue={person?.[key] || ""}/>
          <datalist id={listPrefix+key}>{Array.from(new Set(people.map(p => p[key]).filter(Boolean))).sort().map(v => <option key={v} value={v}/>)}</datalist>
        </Field>)}
        {person && <label className="people-check wide"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/>Persona activa en plantilla</label>}
      </div>
      {error && <p className="people-error" role="alert">{error}</p>}
      <div className="people-dialog-actions"><button type="button" className="people-btn secondary" disabled={busy} onClick={onClose}>Cancelar</button><button className="people-btn" disabled={busy}>{busy ? "Guardando…" : person ? "Guardar cambios" : "Dar de alta"}</button></div>
    </form>
  </Dialog>;
}

function AccessEditor({ person, onClose, notice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/auth/provision", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email:person.email, password:form.get("password")}),
      });
      if (!res.ok) {
        const details = await res.json().catch(() => ({}));
        throw new Error(typeof details.error === "string" ? details.error : details.message || "No se pudo establecer el acceso.");
      }
      notice("Acceso configurado."); onClose();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <Dialog title="Configurar acceso" onClose={onClose} busy={busy}>
    <p className="people-subtitle">Credenciales de {person.name} para entrar con <strong>{person.email}</strong>.</p>
    <p className="people-subtitle">Si ya tiene acceso, al guardar se cambiará su contraseña y se cerrarán sus sesiones anteriores.</p>
    <form onSubmit={submit}>
      <Field label="Contraseña de acceso"><input name="password" autoComplete="new-password" type={visible ? "text" : "password"} minLength={12} maxLength={128} required placeholder="Al menos 12 caracteres" autoFocus /></Field>
      <label className="people-check"><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)}/>Mostrar la contraseña</label>
      {error && <p className="people-error" role="alert">{error}</p>}
      <div className="people-dialog-actions"><button type="button" className="people-btn secondary" onClick={onClose} disabled={busy}>Cancelar</button><button className="people-btn" disabled={busy}>{busy ? "Guardando…" : "Guardar acceso"}</button></div>
    </form>
  </Dialog>;
}

function Record({ person, data, edit, access }) {
  const requests = data.requests.filter(row => row.personId === person.id)
    .sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const courses = new Map(data.courses.map(c => [c.id,c]));
  const editions = new Map(data.editions.map(c => [c.id,c]));
  const records = data.enrollments.filter(row => row.personId === person.id)
    .sort((a,b) => String(editions.get(b.editionId)?.startDate ?? "").localeCompare(String(editions.get(a.editionId)?.startDate ?? "")));
  const hours = records.filter(r => r.accredited).reduce((sum,r) => sum+Number(editions.get(r.editionId)?.hours ?? courses.get(r.courseId)?.hours ?? 0),0);
  return <div className="people-page">
    <Link className="people-link back" href="/campus/personas"><ControlIcon type="back"/> Todas las personas</Link>
    <section className="people-profile-hero">
      <div className="people-profile-heading"><ProfileStamp name={person.name}/><div><p className="people-eyebrow">Expediente formativo</p><h1>{person.name}</h1><p>{[person.position,person.center].filter(Boolean).join(" · ") || person.email}</p></div></div>
      <div className="people-actions"><button className="people-btn secondary" onClick={edit}><ControlIcon type="edit"/>Editar ficha</button>{person.active !== false && <button className="people-btn secondary" onClick={access}><ControlIcon type="key"/>Configurar acceso</button>}
        <Link className="people-btn secondary" href={"/campus/validaciones?persona="+encodeURIComponent(person.id)}>Prácticas en tienda</Link></div>
    </section>
    <section className="people-metrics" aria-label="Resumen del expediente">
      <div><strong>{hoursFormat.format(hours)} h</strong><span>Horas acreditadas</span></div>
      <div><strong>{records.filter(r => r.accredited).length}</strong><span>Acreditaciones</span></div>
      <div><strong>{records.length}</strong><span>Inscripciones</span></div>
      <div><strong>{requests.filter(r => r.status === "pending").length}</strong><span>Solicitudes pendientes</span></div>
    </section>
    <div className="people-record-grid">
      <section className="people-card"><h2>Historial de formación</h2>
        {records.length ? <div className="people-history">{records.map(row => {
          const edition=editions.get(row.editionId), course=courses.get(row.courseId);
          const duration = edition?.hours ?? course?.hours;
          return <article key={row.id}><div className="people-split"><div><strong>{course?.title || edition?.title || "Formación"}</strong><small>{[edition?.title && edition.title !== course?.title ? edition.title : "",edition && periodLabel(edition.startDate,false,edition.startPrecision), duration ? hoursFormat.format(duration)+" h" : ""].filter(Boolean).join(" · ")}</small></div><EnrollmentStatus row={row} edition={edition}/></div>
            {(row.attendance != null || row.passed != null || row.accreditedOn || row.expiresOn) && <p className="people-record-facts">{[row.attendance != null && "Asistencia "+row.attendance+" %",row.passed != null && (row.passed ? "Evaluación superada" : "Evaluación pendiente de superar"),row.accreditedOn && "Acreditada el "+periodLabel(row.accreditedOn,false,edition?.endPrecision),row.expiresOn && "Válida hasta "+periodLabel(row.expiresOn,false,edition?.endPrecision)].filter(Boolean).join(" · ")}</p>}
          </article>;
        })}</div> : <Blank>Esta persona todavía no tiene inscripciones.</Blank>}
      </section>
      <section className="people-card"><h2>Datos de la ficha</h2>
        <dl className="people-details">{[["Correo",person.email],["Departamento",person.department],["Centro",person.center],["Puesto",person.position],["Nivel",person.level],["Responsable",person.manager],["Estado",person.active === false ? "Inactiva" : "Activa"]].map(([key,val])=><div key={key}><dt>{key}</dt><dd>{val || "Sin indicar"}</dd></div>)}</dl>
      </section>
    </div>
    <AssignedCourses data={data} person={person}/>
    <CareerRecord person={person} courses={data.courses} />
    {requests.length > 0 && <section className="people-card"><h2>Solicitudes de formación</h2><div className="people-history">{requests.map(r => <article key={r.id}><div className="people-split"><div><strong>{courses.get(r.courseId)?.title || "Formación"}</strong><small>{r.reason || dateLabel(r.createdAt)}</small></div><Chip type={r.status}>{stateLabels[r.status] || r.status}</Chip></div>{r.decisionNote && <p className="people-record-facts">{r.decisionNote}</p>}</article>)}</div></section>}
  </div>;
}

export function People({ data, route, mutate, navigate, notice }) {
  const [filter, setFilter] = useState("");
  const [center, setCenter] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [editor, setEditor] = useState(null);
  const [access, setAccess] = useState(null);
  const selectedId = route[1];
  const selected = selectedId && data.people.find(p => p.id === selectedId);
  const people = data.people.filter(p => (includeInactive || p.active !== false) && (!center || center === p.center) && matchesSearch([p.name,p.email,p.department,p.center,p.position],filter))
    .sort((a,b) => a.name.localeCompare(b.name,"es"));
  function afterCreate(result, payload) {
    setAccess({ name:payload.name, email:payload.email, destination:result?.id });
  }
  function closeAccess() {
    const destination = access?.destination;
    setAccess(null);
    if (destination && destination !== selectedId) navigate("personas/"+encodeURIComponent(destination));
  }
  return <>
    {selected ? <Record person={selected} data={data} edit={() => setEditor(selected)} access={() => setAccess(selected)} /> : selectedId ? <div className="people-card"><h1>Persona no disponible</h1><Link className="people-link" href="/campus/personas">Volver al directorio <ControlIcon type="arrow"/></Link></div> :
      <div className="people-page">
        <Intro eyebrow="Directorio del equipo" title="Personas" description="Consulta las acreditaciones y el recorrido formativo de cada persona." action={<div className="tx-actions">
          <Link className="tx-button light" href="/campus/acogidas">Onboarding de incorporaciones</Link>
          <Button icon="add" onClick={() => setEditor({new:true})}>Dar de alta</Button></div>}/>
        <section className="people-card people-roster">
          <div className="people-list-tools"><label className="people-search"><ControlIcon type="search"/><input aria-label="Buscar personas" type="search" placeholder="Buscar por nombre, puesto o correo" value={filter} onChange={e => setFilter(e.target.value)}/></label>
            <select aria-label="Filtrar por centro" value={center} onChange={e => setCenter(e.target.value)}><option value="">Todos los centros</option>{Array.from(new Set(data.people.map(p => p.center).filter(Boolean))).sort().map(c => <option key={c}>{c}</option>)}</select>
          </div>
          <div className="people-list-meta"><span aria-live="polite">{people.length} {people.length === 1 ? "persona" : "personas"}</span><label className="people-check"><input type="checkbox" checked={includeInactive} onChange={e => setIncludeInactive(e.target.checked)}/>Incluir inactivas</label></div>
          {people.length ? <><div className="people-directory-heading" aria-hidden="true"><span>Persona</span><span>Centro o departamento</span><span>Nivel</span></div>
          <ul className="people-directory">{people.map(p => <li key={p.id}><Link className="people-directory-link" href={"/campus/personas/"+encodeURIComponent(p.id)}>
            <ProfileStamp name={p.name}/><span className="people-identity"><strong>{p.name}</strong><small>{p.position || p.email}</small><small className="people-mobile-center">{p.center || p.department}</small></span><span className="people-directory-meta">{p.center || p.department || "Sin centro"}{!!p.center && !!p.department && <small>{p.department}</small>}</span><span className="people-directory-level">{p.active === false ? <Chip>Inactiva</Chip> : p.level && <Chip>{p.level}</Chip>}</span><ControlIcon type="arrow"/>
          </Link></li>)}</ul></> : <Blank>{data.people.length ? "No hay coincidencias con estos filtros." : "Da de alta a la primera persona para empezar su expediente."}</Blank>}
        </section>
      </div>}
    {editor && <PersonEditor plan={data.careerPlan} person={editor.new ? null : editor} people={data.people} onClose={() => setEditor(null)} mutate={mutate} notice={notice} onCreated={afterCreate}/>}
    {access && <AccessEditor person={access} onClose={closeAccess} notice={notice}/>}
  </>;
}

function Decision({ request, personName, course, approve, editions, onClose, mutate, notice }) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submit(event) {
    event.preventDefault();if (busy)return;
    const fields = new FormData(event.currentTarget);
    const decisionNote = clean(fields.get("note"));
    const editionId = clean(fields.get("editionId"));
    if (!approve && !decisionNote) {setError("Indica por qué se rechaza para que la persona pueda consultarlo.");return;}
    setBusy(true);setError("");
    try {
      await mutate("POST","/requests/"+encodeURIComponent(request.id)+"/decision",{status:approve ? "approved" : "declined",decisionNote,...(approve && editionId ? {editionId} : {})});
      notice(approve ? "Solicitud aprobada." : "Solicitud rechazada.");onClose();
    } catch(err) {setError(err.message || "No se pudo guardar la respuesta.");}
    finally {setBusy(false);}
  }
  return <Dialog title={approve ? "Aprobar solicitud" : "Rechazar solicitud"} onClose={onClose} busy={busy}><form onSubmit={submit}>
    <div className="people-decision-summary"><strong>{course}</strong><span>{personName}</span></div>
    {approve && editions.length > 0 && <Field label="Inscribir en una convocatoria"><select name="editionId" defaultValue=""><option value="">Aprobar sin inscripción</option>{editions.map(ed => <option key={ed.id} value={ed.id} disabled={ed.participantCount >= ed.capacity}>{ed.title} · {dateLabel(ed.startDate)} · {ed.participantCount >= ed.capacity ? "Completa" : (ed.capacity-ed.participantCount)+" plazas libres"}</option>)}</select></Field>}
    <Field label={approve ? "Mensaje para la persona (opcional)" : "Motivo y alternativa"}><textarea name="note" rows={4} maxLength={500} required={!approve} autoFocus placeholder={approve ? "Puedes indicar el siguiente paso." : "Explica la decisión y, si procede, qué otra opción tiene."}/></Field>
    {error && <p className="people-error" role="alert">{error}</p>}
    <div className="people-dialog-actions"><button type="button" className="people-btn secondary" disabled={busy} onClick={onClose}>Cancelar</button><button className="people-btn" disabled={busy}>{busy ? "Guardando…" : "Confirmar respuesta"}</button></div>
  </form></Dialog>;
}

export function Requests({ data, mutate, notice }) {
  const [tab,setTab] = useState("pending");
  const [search,setSearch] = useState("");
  const [decision,setDecision] = useState(null);
  const people = new Map(data.people.map(p => [p.id,p]));
  const courses = new Map(data.courses.map(c => [c.id,c]));
  const counts = data.requests.reduce((acc,r) => ({...acc,[r.status]:(acc[r.status]||0)+1}),{});
  const filtered = data.requests.filter(r => r.status === tab && matchesSearch([courses.get(r.courseId)?.title,people.get(r.personId)?.name,r.reason],search)).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return <div className="people-page">
    <Intro eyebrow="Departamento de Personas" title="Solicitudes" description="Revisa el motivo de cada petición y comunica la decisión al equipo."/>
    <section className="people-card">
      <div className="people-request-tools"><div className="people-tabs" aria-label="Estado de la solicitud" role="group">{Object.entries({pending:"Pendientes",approved:"Aprobadas",declined:"Rechazadas"}).map(([key,label]) => <button key={key} type="button" aria-pressed={tab===key} onClick={() => setTab(key)}>{label} <span>{counts[key] || 0}</span></button>)}</div>
        <label className="people-search"><ControlIcon type="search"/><input aria-label="Buscar solicitudes" type="search" placeholder="Buscar persona o formación" value={search} onChange={e => setSearch(e.target.value)}/></label>
      </div>
      {filtered.length ? <div className="people-requests">{filtered.map(r => {
        const p=people.get(r.personId), c=courses.get(r.courseId);
        return <article key={r.id} className="people-request"><div className="people-request-main">
          <div className="people-request-meta"><span>{dateLabel(r.createdAt)}</span><Chip type={r.status}>{stateLabels[r.status]}</Chip></div>
          <h2>{c?.title || "Formación"}</h2>
          <div className="people-request-person"><ProfileStamp name={p?.name || "Equipo"}/>{p ? <Link href={"/campus/personas/"+encodeURIComponent(p.id)}>{p.name}</Link> : "Persona del equipo"}<span>{p?.center || p?.department || ""}</span></div>
          {r.origin && <small>{r.origin}</small>}
          {r.reason && <p className="people-reason">{r.reason}</p>}
          {r.review && <details><summary>Valoración de la solicitud</summary><p>{r.review.join(" · ")}</p><ul>{r.checks?.map(([label,ok])=><li key={label}>{ok?"Sí":"Revisar"} · {label}</li>)}</ul></details>}
          {r.decisionNote && <p className="people-reply"><strong>Respuesta de Personas</strong>{r.decisionNote}</p>}
        </div>
        {tab === "pending" && <div className="people-actions"><button className="people-btn" onClick={() => setDecision({request:r,personName:p?.name,course:c?.title,approve:true})}><ControlIcon type="check"/>Aprobar</button><button className="people-btn secondary" onClick={() => setDecision({request:r,personName:p?.name,course:c?.title,approve:false})}>Rechazar</button></div>}
        </article>;
      })}</div> : <Blank>{search ? "No hay solicitudes que coincidan con esa búsqueda." : tab === "pending" ? "El equipo tiene todas sus solicitudes atendidas." : "Todavía no hay solicitudes en este estado."}</Blank>}
    </section>
    {decision && <Decision {...decision} editions={data.editions.filter(ed => ed.courseId === decision.request.courseId && ed.status !== "closed")} mutate={mutate} notice={notice} onClose={() => setDecision(null)}/>}
  </div>;
}
