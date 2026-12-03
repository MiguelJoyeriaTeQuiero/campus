"use client";
import {useState} from "react";
import Link from "next/link";
import "./management.css";
import {Intro,Button,Modal,Field,Icon,Empty,Status,ErrorBox,Metrics,Search,useAction,txHref,dateLabel,durationLabel,formObject,matches} from "./ui";

function Audience({people,selected,onSelected,excluded=[],capacity}){
 const [tab,setTab]=useState("group"),[filter,setFilter]=useState({center:"",department:"",position:"",level:""}),[q,setQ]=useState("");
 const eligible=people.filter(p=>p.active!==false&&!excluded.includes(p.id));
 const group=eligible.filter(p=>Object.entries(filter).every(([k,v])=>!v||p[k]===v));
 const hasFilters=Object.values(filter).some(Boolean);
 function toggle(id){onSelected(selected.includes(id)?selected.filter(p=>p!==id):[...selected,id])}
 return <fieldset className="tx-audience tx-wide"><legend>Participantes</legend><div className="tx-tabs"><button type="button" aria-pressed={tab==="group"} onClick={()=>setTab("group")}>Por colectivo</button><button type="button" aria-pressed={tab==="people"} onClick={()=>setTab("people")}>Por persona</button></div>
 {tab==="group"?<><div className="tx-form-grid">{[["center","Centro"],["department","Departamento"],["position","Puesto"],["level","Nivel"]].map(([k,label])=><Field label={label} key={k}><select value={filter[k]} onChange={e=>setFilter({...filter,[k]:e.target.value})}><option value="">Todos</option>{[...new Set(eligible.map(p=>p[k]).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}</select></Field>)}</div><div className="tx-inline-sum"><span>{hasFilters?group.length+" personas coinciden":"Selecciona un criterio para agrupar personas."}</span><Button variant="light" disabled={!hasFilters||!group.length} onClick={()=>onSelected([...new Set([...selected,...group.map(p=>p.id)])])}>Añadir colectivo</Button></div></>:<><Search value={q} onChange={setQ} placeholder="Buscar por nombre o centro"/><div className="tx-select-people">{eligible.filter(p=>matches(p.name+" "+p.center,q)).map(p=><label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} onChange={()=>toggle(p.id)}/><span>{p.name}<small>{p.center} · {p.position}</small></span></label>)}</div></>}
 <div className="tx-inline-sum"><strong>{selected.length} seleccionadas{capacity!==undefined?" · "+capacity+" plazas libres":""}</strong>{selected.length>0&&<button className="tx-link" type="button" onClick={()=>onSelected([])}>Limpiar</button>}</div>{selected.length>0&&<div className="tx-chips">{selected.map(id=><button key={id} type="button" onClick={()=>toggle(id)} aria-label={"Quitar a "+people.find(p=>p.id===id)?.name}>{people.find(p=>p.id===id)?.name} ×</button>)}</div>}
 </fieldset>
}
function EditionForm({data,source,duplicate=false,onClose,coursePreset,mutate,navigate,notice}){
 const a=useAction(),c=source||{},[courseId,setCourse]=useState(c.courseId||coursePreset||data.courses.find(x=>x.active!==false)?.id||""),[selected,setSelected]=useState([]),[capacity,setCapacity]=useState(c.capacity||12),[start,setStart]=useState(duplicate?"":c.startDate?.slice(0,10)||"");
 const existing=Boolean(source&&!duplicate), course=data.courses.find(v=>v.id===courseId);
 function submit(e){e.preventDefault();const v=formObject(e);a.run(async()=>{if(selected.length>Number(capacity))throw Error("La selección supera las plazas disponibles.");const body={courseId,title:v.title.trim()||course?.title,startDate:v.startDate,endDate:v.endDate||v.startDate,center:v.center,trainer:v.trainer,capacity:Number(capacity),cost:Number(v.cost),actualCost:existing&&v.actualCost!==""?Number(v.actualCost):null,status:existing?v.status:"planned",personIds:selected};const result=await mutate(existing?"PUT":"POST",existing?"/editions/"+c.id:duplicate?"/editions/"+c.id+"/duplicate":"/editions",body);notice(existing?"Convocatoria actualizada":"Convocatoria programada");onClose?.();navigate("convocatorias/"+result.id)})}
 return <form onSubmit={submit} className="tx-form-grid"><Field label="Curso del catálogo" wide><select name="courseId" required value={courseId} onChange={e=>setCourse(e.target.value)} disabled={existing||duplicate}>{data.courses.filter(x=>x.active!==false||x.id===courseId).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>{course&&<p className="tx-form-note tx-wide"><Icon name="catalogo"/> {durationLabel(course.hours)} · {course.modality} · {course.department}</p>}
 <Field label="Nombre de la convocatoria" wide hint="Si lo dejas en blanco se usará el nombre del curso."><input name="title" defaultValue={c.title||""} placeholder={course?.title}/></Field>
 <h3 className="mg-form-heading tx-wide">Organización de la sesión</h3>
 <Field label="Inicio"><input name="startDate" type="date" required value={start} onChange={e=>setStart(e.target.value)}/></Field><Field label="Fin" hint="Si dura un día, basta con la fecha de inicio."><input name="endDate" type="date" min={start} defaultValue={duplicate?"":c.endDate?.slice(0,10)||""}/></Field>
 <Field label="Centro o lugar"><input name="center" list="tx-centres" defaultValue={c.center} placeholder="Centro, aula o campus online"/><datalist id="tx-centres">{[...new Set(data.people.map(p=>p.center).filter(Boolean))].map(x=><option key={x}>{x}</option>)}</datalist></Field>
 <Field label="Formador o proveedor"><input name="trainer" defaultValue={c.trainer}/></Field><Field label="Plazas"><input type="number" required min={existing?Math.max(1,c.participantCount||0):1} max={10000} value={capacity} onChange={e=>setCapacity(e.target.value)}/></Field><Field label="Coste de la convocatoria (€)"><input name="cost" type="number" required min="0" step=".01" defaultValue={c.cost||0}/></Field>
 {existing&&<><Field label="Coste real (€)"><input type="number" name="actualCost" min="0" step=".01" placeholder="Por confirmar" defaultValue={c.actualCost??""}/></Field><Field label="Estado"><select name="status" defaultValue={c.status}>{c.status==="closed"&&<option value="closed">Cerrada</option>}<option value="active">En curso</option><option value="planned">Planificada</option></select></Field></>}
 {!existing&&<Audience people={data.people} selected={selected} onSelected={setSelected} capacity={Number(capacity)}/>}
 <div className="tx-wide"><ErrorBox message={a.error}/><div className="tx-form-actions"><Button variant="light" onClick={onClose||(()=>navigate("convocatorias"))}>Cancelar</Button><Button type="submit" icon="check" disabled={a.busy||!courseId}>{a.busy?"Guardando…":existing?"Guardar cambios":"Programar convocatoria"}</Button></div></div></form>
}
function Enroll({data,edition,mutate,onClose,notice}){
 const [selected,setSelected]=useState([]);const a=useAction();const ids=data.enrollments.filter(x=>x.editionId===edition.id).map(x=>x.personId);const available=edition.capacity-ids.length;
 return <Modal title="Añadir participantes" subtitle={edition.title} onClose={onClose}><Audience people={data.people} selected={selected} onSelected={setSelected} excluded={ids} capacity={available}/><ErrorBox message={a.error}/><div className="tx-form-actions"><Button onClick={()=>a.run(async()=>{await mutate("POST","/editions/"+edition.id+"/enroll",{personIds:selected});notice("Participantes inscritos");onClose()})} disabled={!selected.length||selected.length>available||a.busy}>Inscribir a {selected.length}</Button></div></Modal>
}
function Attendance({data,edition,course,mutate,onClose,notice}){
 const a=useAction();
 const original=data.enrollments.filter(x=>x.editionId===edition.id);
 const [rows,setRows]=useState(original.map(x=>({personId:x.personId, attendance:x.attendance??"", passed:x.passed==null?"":x.passed?"yes":"no", evidence:x.evidence||""})));
 const [close,setClose]=useState(false);
 const criterion=edition.accreditation||course?.accreditation||"attendance";
 const count=rows.filter(row=>row.attendance!=="").length;
 const names=new Map(data.people.map(p=>[p.id,p.name]));
 function update(index,key,value){setRows(old=>old.map((r,i)=>i===index?{...r,[key]:value}:r))}
 function submit(e){
   e.preventDefault();
   a.run(async()=>{
     const completed=rows.filter(r=>r.attendance!=="");
     if(!completed.length)throw Error("Registra la asistencia de al menos una persona.");
     if(close&&completed.length!==rows.length)throw Error("Completa la asistencia de todo el grupo antes de cerrar.");
     await mutate("POST","/editions/"+edition.id+"/attendance",{rows:completed.map(r=>({...r,attendance:Number(r.attendance),passed:r.passed===""?null:r.passed==="yes"})),close});
     notice(close?"Convocatoria cerrada":"Asistencia guardada");
     onClose();
   })
 }
 return <Modal title="Asistencia y resultados" subtitle={edition.title} onClose={onClose}>
   <form onSubmit={submit} className="tx-stack">
     <div className="mg-attendance-summary">
       <div><strong>{count} de {rows.length} registradas</strong><small>Asistencia mínima · {edition.minAttendance??course?.minAttendance}%</small></div>
       <Button icon="check" variant="light" onClick={()=>setRows(rows.map(x=>({...x,attendance:100})))}>Marcar a todos presentes</Button>
     </div>
     {rows.map((r,i)=><fieldset key={r.personId} className="mg-attendance-row">
       <legend>{names.get(r.personId)||"Participante"}</legend>
       <div className="tx-form-grid">
         <Field label="Asistencia (%)"><input type="number" min="0" max="100" value={r.attendance} onChange={e=>update(i,"attendance",e.target.value)}/></Field>
         {criterion!=="attendance"&&<>
           <Field label={criterion==="checklist"?"Verificación":"Evaluación"}><select value={r.passed} onChange={e=>update(i,"passed",e.target.value)}><option value="">Sin evaluar</option><option value="yes">Superada</option><option value="no">Pendiente de superar</option></select></Field>
           <Field wide label="Evidencia o referencia"><input value={r.evidence} onChange={e=>update(i,"evidence",e.target.value)} placeholder="Referencia al checklist o la prueba"/></Field>
         </>}
       </div>
     </fieldset>)}
     <label className="tx-check"><input type="checkbox" checked={close} onChange={e=>setClose(e.target.checked)}/> Cerrar la convocatoria al guardar los resultados</label>
     <ErrorBox message={a.error}/><div className="tx-form-actions"><Button type="submit" disabled={a.busy||!rows.length}>Guardar resultados</Button></div>
   </form>
 </Modal>
}
export function Editions(props){
 const {route,data,admin,mutate,navigate,notice}=props;const [dialog,setDialog]=useState(""),[q,setQ]=useState(""),[status,setStatus]=useState("");
 const all=[...data.editions].sort((a,b)=>(a.startDate||"").localeCompare(b.startDate||""));
 if(route[1]==="nueva"&&admin){const pre=typeof window!=="undefined"?new URLSearchParams(window.location.search).get("curso"):"";return <><Link className="tx-back" href={txHref("convocatorias")}><Icon name="back"/> Convocatorias</Link><Intro eyebrow="Plan de formación" title="Nueva convocatoria" description="Selecciona una ficha del catálogo y organiza una edición para tu equipo."/><section className="tx-panel tx-form-panel">{data.courses.some(c=>c.active!==false)?<EditionForm {...props} coursePreset={pre}/>:<Empty title="Crea un curso antes de programar"><Link className="tx-link" href={txHref("catalogo")}>Abrir catálogo</Link></Empty>}</section></>}
 if(route[1]){const e=all.find(x=>x.id===route[1]);if(!e)return <Empty title="Convocatoria no disponible"><Link href={txHref("convocatorias")}>Volver al calendario</Link></Empty>;const c=data.courses.find(x=>x.id===e.courseId);const rows=data.enrollments.filter(x=>x.editionId===e.id);const open=e.status!=="closed";
 return <><Link href={txHref("convocatorias")} className="tx-back"><Icon name="back"/> {admin?"Convocatorias":"Mi calendario"}</Link><Intro eyebrow={[c?.code,c?.modality].filter(Boolean).join(" · ")} title={e.title||c?.title} description={[e.center,e.trainer,e.provisional?"Pendiente de concretar":""].filter(Boolean).join(" · ")} action={<Status value={e.status}/>}/>
 {admin&&<div className="tx-actionbar">{open&&<><Button icon="checklist" disabled={!rows.length} onClick={()=>setDialog("attendance")}>Pasar asistencia</Button><Button variant="light" icon="personas" disabled={rows.length>=e.capacity} onClick={()=>setDialog("enroll")}>Añadir participantes</Button></>}<Button variant="light" icon="edit" onClick={()=>setDialog("edit")}>{open?"Editar":"Editar cierre"}</Button><Button variant="light" icon="copy" onClick={()=>setDialog("duplicate")}>Duplicar</Button></div>}
 <Metrics items={[[dateLabel(e.startDate,true,e.startPrecision),"Inicio"],[dateLabel(e.endDate,true,e.endPrecision),"Fin"],[durationLabel(e.hours??c?.hours),"Duración"],[admin?(e.participantCount||0)+" / "+e.capacity:c?.modality,admin?"Plazas ocupadas":"Modalidad"]]}/>
 <section className="tx-panel"><div className="tx-section-head"><h2>{admin?"Participantes":"Mi inscripción"}</h2><Link className="tx-link" href={txHref("catalogo/"+e.courseId)}>Ficha del curso <Icon name="arrow"/></Link></div>{rows.length?rows.map(r=><div className="tx-list-row" key={r.id}><span><b>{admin?data.people.find(p=>p.id===r.personId)?.name||"Participante":data.me?.name}</b><small>{r.origin && r.origin+" · "}{r.attendance==null?(r.accredited?"Formación acreditada":"Asistencia por registrar"):"Asistencia "+r.attendance+" %"}{r.evidence?" · "+r.evidence:""}</small></span><Status value={r.accredited?"accredited":"planned"}>{r.accredited?"Acreditada":"Inscrita"}</Status></div>):<Empty title={admin?"Todavía no hay participantes":"Sin inscripción para esta convocatoria"}>{!admin&&<Link href={txHref("catalogo/"+e.courseId)} className="tx-link">Consultar el curso</Link>}</Empty>}</section>
 {(dialog==="edit"||dialog==="duplicate")&&<Modal title={dialog==="edit"?"Editar convocatoria":"Duplicar convocatoria"} onClose={()=>setDialog("")}><EditionForm {...props} source={e} duplicate={dialog==="duplicate"} onClose={()=>setDialog("")}/></Modal>}{dialog==="enroll"&&<Enroll data={data} edition={e} mutate={mutate} notice={notice} onClose={()=>setDialog("")}/>} {dialog==="attendance"&&<Attendance data={data} edition={e} course={c} mutate={mutate} notice={notice} onClose={()=>setDialog("")}/>}</>}
 const filtered=all.filter(e=>(!status||e.status===status)&&matches([e.title,e.center,e.trainer].join(" "),q));
 const agenda=filtered.filter(e=>e.status!=="closed");
 const archive=filtered.filter(e=>e.status==="closed").reverse();
 const groups=[{title:"En curso y programadas",editions:agenda},{title:"Historial de convocatorias",editions:archive}].filter(group=>group.editions.length);
 const showGroupTitle=groups.length>1;
 const MonthTitle=showGroupTitle?"h3":"h2";
 return <>
   <Intro eyebrow={admin?"Plan de formación":"Mi formación"} title={admin?"Convocatorias":"Mi calendario"} description={admin?"Gestiona fechas, participantes y resultados desde una misma convocatoria.":"Consulta tus fechas, el lugar y el estado de cada inscripción."} action={admin&&<Link className="tx-button" href={txHref("convocatorias/nueva")}><Icon name="add"/> Nueva convocatoria</Link>}/>
   <div className="mg-index-tools">
     <Search value={q} onChange={setQ} placeholder="Buscar por curso, centro o formador"/>
     <label className="mg-select"><select value={status} aria-label="Estado de convocatoria" onChange={e=>setStatus(e.target.value)}><option value="">Todos los estados</option><option value="planned">Planificada</option><option value="active">En curso</option><option value="closed">Cerrada</option></select><Icon name="down" size={14}/></label>
     <span className="mg-result-count" role="status">{filtered.length} {filtered.length===1?"convocatoria":"convocatorias"}</span>
   </div>
   {groups.map(group=><section key={group.title} aria-label={group.title} className="mg-agenda-section">
     {showGroupTitle&&<h2>{group.title}</h2>}
     <div className="mg-agenda">{[...groupByMonth(group.editions)].map(([month,editions])=><section className="mg-month" key={month}>
     <MonthTitle>{month.length===4?month:month?new Intl.DateTimeFormat("es-ES",{month:"long",year:"numeric"}).format(new Date(month+"-01T12:00:00")):"Fecha por confirmar"}</MonthTitle>
     <div className="mg-sessions">{editions.map(e=><Link href={txHref("convocatorias/"+e.id)} key={e.id} className="mg-session">
       <DateTile date={e.startDate} precision={e.startPrecision}/>
       <div className="mg-session-copy"><strong>{e.title}</strong><small>{[e.center,e.trainer].filter(Boolean).join(" · ")}</small></div>
       {admin&&<span className="mg-occupancy"><span>{e.participantCount||0} / {e.capacity} plazas</span><progress max={e.capacity||1} value={e.participantCount||0} aria-label={"Ocupación de "+e.title}/></span>}
       <Status value={e.status}/><Icon name="chevron" size={17}/>
     </Link>)}</div>
   </section>)}</div></section>)}
   {!filtered.length&&<Empty title={all.length?"Sin convocatorias para esta selección":"Todavía no hay convocatorias"}>{q||status?<button className="tx-link" onClick={()=>{setQ("");setStatus("")}}>Quitar filtros</button>:null}</Empty>}
 </>;
}
function groupByMonth(editions){
 const months=new Map();
 for(const edition of editions){
   const month=edition.startDate?.slice(0,edition.startPrecision===4?4:7)||"";
   if(!months.has(month))months.set(month,[]);
   months.get(month).push(edition);
 }
 return months;
}
const calendarMonth = new Intl.DateTimeFormat("es-ES", {month:"long", timeZone:"UTC"});

export function DateTile({date,precision=10}) {
 const stamp = typeof date === "string" ? date.slice(0,precision === 4 || precision === 7 ? precision : 10) : "";
 const iso = stamp.length === 4 ? stamp+"-01-01" : stamp.length === 7 ? stamp+"-01" : stamp;
 const day = new Date(iso+"T12:00:00Z");
 if (Number.isNaN(day.getTime()) || day.toISOString().slice(0,10) !== iso) {
   return <span className="tx-date tx-date-pending">
     <span className="tx-date-heading">Fecha</span><span className="tx-date-value">Sin fijar</span>
   </span>;
 }
 const exact = stamp.length === 10;
 const heading = stamp.length === 4 ? "Año" : calendarMonth.format(day).slice(0,3);
 const fullLabel = dateLabel(iso,false,stamp.length);
 return <time dateTime={stamp} className={"tx-date"+(exact?"":" tx-date-period")} aria-label={fullLabel} title={fullLabel}>
   <span className="tx-date-heading">{heading}</span>
   <span className="tx-date-value">{exact ? day.getUTCDate() : stamp.slice(0,4)}</span>
 </time>;
}

