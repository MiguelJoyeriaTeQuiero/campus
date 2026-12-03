"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {CourseMaterials} from "./CourseMaterials";
import {CourseHero} from "./CourseHero";
import {Intro,Field,Button,Modal,Icon,Empty,ErrorBox,Search,Status,useAction,matches,txHref,dateLabel,durationLabel,formObject} from "./ui";
import {AssignedCourses, PositionPlan, assignmentLabels} from "./PositionPlan";
import {RoleShiftInvite} from "./RoleShift";
import "./management.css";

const coverage={attendance:"Asistencia",assessment:"Evaluación",checklist:"Checklist práctico"};
function CourseForm({course,mutate,onClose,onCreated,notice}){
 const a=useAction();const c=course||{};
 function submit(e){e.preventDefault();const v=formObject(e);const body={...v,hours:v.hours ? Number(v.hours) : null,accreditation:v.accreditation || null,minAttendance:v.minAttendance ? Number(v.minAttendance) : null,validityMonths:v.validityMonths ? Number(v.validityMonths) : null,active:v.active==="on"};
 a.run(async()=>{const saved=await mutate(course?"PUT":"POST",course?"/courses/"+c.id:"/courses",body);notice(course?"Ficha actualizada":"Formación creada");if(course)onClose();else onCreated(saved.id)})}
 return <Modal title={course?"Editar formación":"Nueva formación"} onClose={onClose}><form onSubmit={submit} className="tx-form-grid">
 <h3 className="mg-form-heading tx-wide">Información del curso</h3>
 <Field label="Nombre del curso" wide><input name="title" required maxLength={140} defaultValue={c.title} autoFocus/></Field>
 <Field label="Código"><input name="code" readOnly={!!c.official} maxLength={48} placeholder="Se genera al guardar" defaultValue={c.code}/></Field>
 <Field label="Departamento"><input name="department" required defaultValue={c.department||"Tiendas"}/></Field>
 <Field label="Modalidad"><select name="modality" defaultValue={course ? c.modality || "" : "Presencial"}><option value="">Por definir</option>{[...new Set(["Presencial","Online","Interna","Mixta",c.modality].filter(Boolean))].map(v=><option key={v}>{v}</option>)}</select></Field>
 <Field label="Duración (horas)"><input type="number" min=".1" step="any" name="hours" defaultValue={course ? c.hours ?? "" : 2}/></Field>
 <Field label="Descripción" wide><textarea name="description" rows={2} defaultValue={c.description}/></Field>
 <h3 className="mg-form-heading tx-wide">Materiales</h3>
 {!course && <p className="tx-quiet tx-wide">Al guardar se abrirá la ficha del curso, donde podrás subir archivos y escribir lecciones.</p>}
 <Field label="Enlace principal (opcional)" wide><input type="text" inputMode="url" name="contentUrl" placeholder="https://" defaultValue={c.contentUrl}/></Field>
 <Field label="Cuaderno interactivo" wide><select name="practiceKey" defaultValue={c.practiceKey||""}><option value="">Sin cuaderno</option><option value="gestion-equipos">Gestión de equipos · tres prácticas</option></select></Field>
 <h3 className="mg-form-heading tx-wide">Acreditación</h3>
 <Field label="Cómo se acredita"><select name="accreditation" defaultValue={course ? c.accreditation || "" : "attendance"}><option value="">Por definir</option>{Object.entries(coverage).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
 <Field label="Asistencia mínima (%)"><input type="number" name="minAttendance" min="0" max="100" defaultValue={course ? c.minAttendance??"" : 75}/></Field>
 <Field label="Validez en meses" hint="0 si la acreditación no caduca"><input name="validityMonths" type="number" min="0" max="600" defaultValue={course ? c.validityMonths??"" : 0}/></Field>
 <label className="tx-check"><input type="checkbox" name="active" defaultChecked={c.active!==false}/> Disponible en el catálogo</label>
 <div className="tx-wide"><ErrorBox message={a.error}/><div className="tx-form-actions"><Button variant="light" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={a.busy}>{a.busy?"Guardando…":"Guardar formación"}</Button></div></div>
 </form></Modal>
}
function RequestForm({course,mutate,onClose,notice}){
 const a=useAction();function submit(e){e.preventDefault();const v=formObject(e);a.run(async()=>{await mutate("POST","/requests",{courseId:course.id,reason:v.reason});notice("Solicitud enviada a Personas");onClose()})}
 return <Modal title="Solicitar formación" subtitle={course.title} onClose={onClose}><form onSubmit={submit} className="tx-stack"><Field label="¿Qué te gustaría aprender?"><textarea name="reason" required maxLength={1000} rows={3} autoFocus/></Field><ErrorBox message={a.error}/><div className="tx-form-actions"><Button type="submit" disabled={a.busy}>Enviar solicitud</Button></div></form></Modal>
}
function CourseCard({course}) {
  const icon = course.hasPractice ? "checklist" : course.modality === "Online" ? "play" : "catalogo";
  return <Link href={txHref("catalogo/"+course.id)} className="mg-course-card">
    <div className="mg-course-top">
      <span className="mg-course-icon"><Icon name={icon} size={21}/></span>
      <span className="mg-course-code">{course.code}</span>
      {course.active === false && <Status>Archivada</Status>}
    </div>
    <div className="mg-course-copy">
      {course.department && <span className="mg-department">{course.department}</span>}
      <h2>{course.title}</h2>
      {course.description && <p>{course.description}</p>}
    </div>
    <div className="mg-course-bottom">
      <span><Icon name="clock" size={15}/> {durationLabel(course.hours)}{course.modality && " · "+course.modality}</span>
      <span className="mg-course-arrow"><Icon name="arrow" size={17}/></span>
    </div>
  </Link>;
}

export function Catalog({data,route,mutate,notice,admin,refresh}) {
  const router=useRouter();
  const [q,setQ]=useState(""), [filter,setFilter]=useState(""), [form,setForm]=useState(null), [mode,setMode]=useState("");
  const [archives,setArchives]=useState(false);
  const course=data.courses.find(c=>c.id===route[1]);
  const newCourseRoute=admin && route.length===2 && route[1]==="nueva" && !course;
  if(route[1]&&!course&&!newCourseRoute)return <Empty title="Formación no disponible"><Link href={txHref("catalogo")}>Volver al catálogo</Link></Empty>;
  function closeForm(){
    if(newCourseRoute)router.replace(txHref("catalogo"));
    else setForm(null);
  }
  const catalog=data.courses.filter(c=>c.active!==false || (admin && archives));
  const departments=[...new Set(catalog.map(c=>c.department).filter(Boolean))].sort();
  const list=catalog.filter(c=>(!filter||filter===c.department)&&matches([c.title,c.code,c.department,c.previousTitle].join(" "),q));
  const editions=course?data.editions.filter(e=>e.courseId===course.id):[];
  const own=course?data.enrollments.find(e=>e.courseId===course.id&&e.personId===data.me?.id):null;
  const pending=course?data.requests.find(r=>r.courseId===course.id&&r.personId===data.me?.id&&r.status!=="declined"):null;
  const assignment=data.assignments?.[data.me?.id]?.find(r=>r.courseId===course?.id);
  const needsTerms=course?.official && (course.hours==null || !course.accreditation || course.minAttendance==null);

  return <>{course ? <>
    <Link className="tx-back" href={txHref("catalogo")}><Icon name="back"/> Catálogo</Link>
    <CourseHero key={course.id} course={course} admin={admin} notice={notice}>
      {admin ? <>
        {!needsTerms && <Link className="tx-button" href={txHref("convocatorias/nueva")+"?curso="+encodeURIComponent(course.id)}><Icon name="add" size={16}/> Programar convocatoria</Link>}
        <Button icon="edit" variant="light" onClick={()=>setForm(course)}>{needsTerms?"Completar ficha para convocar":"Editar ficha"}</Button>
      </> : <>
        {assignment ? <Status>{assignmentLabels[assignment.status]}</Status> : own ? <Status value={own.accredited?"accredited":"active"}>{own.accredited?"Acreditada":"Inscrita"}</Status> : pending ? <Status value={pending.status}/> : course.active!==false && <Button onClick={()=>setMode("request")}>Solicitar formación</Button>}
        {own&&course.hasPractice && <Link className="tx-button" href={txHref("practica/"+course.id)}>Abrir cuaderno de prácticas <Icon name="arrow" size={16}/></Link>}
      </>}
    </CourseHero>
    {(admin || data.enrollments.some(e=>e.courseId===course.id && e.personId===data.me?.id && e.accredited)) &&
      <Link className="tx-back" href={txHref("novedades/"+encodeURIComponent(course.id))}><Icon name="layers" size={17}/> Novedades de este curso <Icon name="arrow" size={15}/></Link>}
    <CourseMaterials key={course.id} course={course} admin={admin} enrolled={Boolean(own)} accountId={data.me?.id} mutate={mutate} notice={notice} refresh={refresh}/>
    <div className="tx-columns">
      <section className="tx-panel"><h2>Convocatorias</h2>
        {editions.length ? editions.map(e=><Link key={e.id} className="tx-list-row" href={txHref("convocatorias/"+e.id)}>
          <span><b>{e.title||course.title}</b><small>{dateLabel(e.startDate,false,e.startPrecision)} · {e.center||"Todos los centros"}</small></span><Status value={e.status}/><Icon name="chevron"/>
        </Link>) : <Empty title="Sin convocatoria programada"/>}
      </section>
      <section className="tx-panel"><h2>Ficha del curso</h2>
        <dl className="tx-properties">{[...(course.credentialLabel?[["Documento acreditativo",course.credentialLabel]]:[]),["Modalidad",course.modality||"Por definir"],["Duración",durationLabel(course.hours)],["Acreditación",coverage[course.accreditation]||"Por definir"],["Asistencia mínima",course.minAttendance==null?"Por definir":course.minAttendance+" %"],["Validez",course.validityMonths?course.validityMonths+" meses":course.validityMonths==null?"Por definir":"Sin caducidad"]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
    </div>
  </> : <>
    <Intro eyebrow={admin?"Plan de formación":"Mi formación"} title="Catálogo de formación" description="Consulta las fichas, sus materiales y las próximas convocatorias." action={admin&&<Button icon="add" onClick={()=>setForm({})}>Nueva formación</Button>}/>
    <div className="mg-index-tools">
      <Search value={q} onChange={setQ} placeholder="Buscar curso o código"/>
      <label className="mg-select"><select aria-label="Filtrar por departamento" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todos los departamentos</option>{departments.map(d=><option key={d}>{d}</option>)}</select><Icon name="down" size={14}/></label>
      {admin && data.courses.some(c=>!c.active) && <label className="tx-check"><input type="checkbox" checked={archives} onChange={e=>setArchives(e.target.checked)}/>Incluir archivadas</label>}
      <span className="mg-result-count" role="status">{list.length} {list.length===1?"formación":"formaciones"}</span>
    </div>
    <div className="mg-course-grid">{list.map(c=><CourseCard key={c.id} course={c}/>)}</div>
    {!list.length && <Empty title={catalog.length?"Sin formaciones para esta búsqueda":"Todavía no hay formaciones"}>{catalog.length && (q||filter) ? <button className="tx-link" onClick={()=>{setQ("");setFilter("")}}>Quitar filtros</button> : null}</Empty>}
  </>}
    {(newCourseRoute||form)&&<CourseForm course={form?.id?form:null} notice={notice} mutate={mutate} onClose={closeForm} onCreated={id=>{setForm(null);router.replace(txHref("catalogo/"+id));}}/>}
    {mode==="request"&&<RequestForm course={course} notice={notice} mutate={mutate} onClose={()=>setMode("")}/>}
  </>;
}
function PathForm({pathway,data,onClose,mutate,notice}){
 const a=useAction(), p=pathway||{};
 function submit(e){e.preventDefault();const fd=new FormData(e.currentTarget);a.run(async()=>{await mutate(p.id?"PUT":"POST",p.id?"/pathways/"+p.id:"/pathways",{title:fd.get("title"),position:fd.get("position"),level:fd.get("level"),courseIds:fd.getAll("courses")});notice("Itinerario guardado");onClose()})}
 return <Modal title={p.id?"Editar itinerario":"Nuevo itinerario"} onClose={onClose}><form onSubmit={submit} className="tx-form-grid"><Field wide label="Nombre del itinerario"><input required autoFocus name="title" defaultValue={p.title}/></Field><Field label="Puesto"><input name="position" list="positions" placeholder="Todos los puestos" defaultValue={p.position}/><datalist id="positions">{[...new Set(data.people.map(x=>x.position))].map(x=><option key={x}>{x}</option>)}</datalist></Field><Field label="Nivel"><input name="level" list="levels" placeholder="Todos los niveles" defaultValue={p.level}/><datalist id="levels">{[...new Set(data.people.map(x=>x.level))].map(x=><option key={x}>{x}</option>)}</datalist></Field><fieldset className="tx-checklist tx-wide"><legend>Cursos del itinerario</legend>{data.courses.filter(c=>c.active||p.courseIds?.includes(c.id)).map(c=><label key={c.id}><input type="checkbox" name="courses" value={c.id} defaultChecked={p.courseIds?.includes(c.id)}/>{c.title}</label>)}</fieldset><div className="tx-wide"><ErrorBox message={a.error}/><div className="tx-form-actions"><Button type="submit" disabled={a.busy}>Guardar itinerario</Button></div></div></form></Modal>
}
export function Pathways({data,admin,mutate,notice}){
  const [form,setForm]=useState(null);
  const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Atlantic/Canary"});
  const done=new Set(data.enrollments.filter(e=>e.personId===data.me?.id&&e.accredited&&(!e.expiresOn||e.expiresOn>=today)).map(e=>e.courseId));
  const courses=new Map(data.courses.map(c=>[c.id,c]));
  return <>
    <Intro eyebrow={admin?"Desarrollo profesional":data.me?.position} title={admin?"Itinerarios por puesto":"Mi camino"} description={admin?"Elige qué cursos corresponden a cada puesto y nivel.":"Consulta las formaciones que corresponden a tu nivel y tu progreso."} action={admin&&<Button icon="add" onClick={()=>setForm({})}>Nuevo itinerario</Button>}/>
    <div className="tx-stack">
      <RoleShiftInvite/>
      {!admin && <AssignedCourses data={data} person={data.me}/>}
      <PositionPlan data={data} admin={admin}/>
      {data.pathways.map(path=>{
      const completed=path.courseIds.filter(id=>done.has(id)).length;
      return <section className="tx-panel mg-path" key={path.id}>
        <div className="tx-section-head">
          <div><span className="tx-kicker">{path.position||"Todos los puestos"} · {path.level||"Todos los niveles"}</span><h2>{path.title}</h2></div>
          {admin?<Button icon="edit" variant="light" onClick={()=>setForm(path)}>Editar itinerario</Button>:<Status tone={completed&&completed===path.courseIds.length?"success":""}>{completed} / {path.courseIds.length} acreditadas</Status>}
        </div>
        {path.additionalRequirement && <p>{path.additionalRequirement}</p>}
        {path.courseIds.map(id=>{
          const c=courses.get(id);
          return c&&<Link className="tx-list-row" key={id} href={txHref("catalogo/"+id)}>
            <i className={done.has(id)?"complete":""}><Icon name={done.has(id)?"check":"catalogo"} size={17}/></i>
            <span><b>{c.title}</b><small>{durationLabel(c.hours)} · {c.modality}{done.has(id)?" · Acreditada":""}</small></span><Icon name="chevron"/>
          </Link>;
        })}
      </section>;
    })}</div>
    {!data.pathways.length&&!data.careerPlan&&<Empty title="Sin itinerario asignado">{admin?"Crea un itinerario y selecciona sus formaciones.":"Personas podrá vincular un itinerario a tu puesto y nivel."}</Empty>}
    {form&&<PathForm pathway={form} data={data} mutate={mutate} notice={notice} onClose={()=>setForm(null)}/>}
  </>;
}
