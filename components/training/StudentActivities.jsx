"use client";

import Link from "next/link";
import {Icon,dateLabel,txHref} from "./ui";
import {coverSource} from "./appearance-options";
import {actionPhoto,heroImageProps} from "./student-hero-photo";
import {materialAnchor,videoTime} from "./course-progress";
import "./student-activities.css";

const actionLabels={
  ensayo:["Ensayo general","Responder a mi equipo"],apoyo:["Refuerzo en tienda","Practicar este paso"],
  novedades:["Cambio en un curso","Revisar el cambio"],turno:["Simulación de puesto","Continuar mi turno"],
  practica:["Cuaderno de prácticas","Retomar mi cuaderno"]
};
const week={title:"Así será tu primera semana",detail:"Consulta tu itinerario, localiza tu primera sesión y conoce las herramientas de tu puesto.",label:"Ver mis primeros pasos",route:"bienvenida"};

function suggestedAction({activity,unfinished,progress,data,featured,path,starter}) {
  const pending=activity.result?.nextAction;
  if (pending) {
    const [context,label]=actionLabels[pending.kind];
    return {...pending,context,label};
  }
  if (unfinished) {
    const {materialId,courseId,title,courseTitle,seconds,duration}=unfinished;
    return {context:"Continúa tu vídeo",title,detail:courseTitle+" · "+videoTime(seconds)+" de "+videoTime(duration),label:"Retomar el vídeo",
      route:"catalogo/"+encodeURIComponent(courseId)+"?material="+encodeURIComponent(materialId)+"#"+encodeURIComponent(materialAnchor(materialId))};
  }
  if (activity.loading || progress.loading) return {title:"Buscando tu siguiente paso…",loading:true};
  if (starter && !activity.error && !progress.error) return week;
  if (featured) return {context:featured.status==="active"?"Tu formación en curso":"Tu próxima sesión",title:featured.title,
    detail:[dateLabel(featured.startDate,true,featured.startPrecision),featured.center].filter(Boolean).join(" · "),
    label:"Ver mi convocatoria",route:"convocatorias/"+encodeURIComponent(featured.id)};
  if (path && path.completed<path.total) return {context:"Mi itinerario",title:path.title,
    detail:path.completed+" de "+path.total+" cursos acreditados",label:"Continuar mi camino",route:"camino"};
  if (!activity.error && !progress.error && !data.enrollmentCount && !path) return week;
  return {title:"Elige qué practicar hoy",detail:"Vive un turno de otro puesto y descubre cómo resolverías tres decisiones de su día a día.",label:"Probar otro puesto",route:"turno"};
}

export function StudentHero({activity,unfinished,progress,data,featured,path,starter,name,preferences,customCover,coverReady,children}) {
  const action=suggestedAction({activity,unfinished,progress,data,featured,path,starter});
  const selected=coverSource(preferences.cover,customCover);
  const photo=coverReady && (selected || (!activity.loading && actionPhoto(action)));
  return <header className="student-action-hero" data-cover={preferences.cover}>
    <div className="student-action-copy">
      <p className="student-action-greeting">Hola, {name}{(data.prototypeDemo || data.prototypeLearner) && " · Datos del prototipo"}</p>
      {action.context && <span className="student-action-context">{action.context}</span>}
      <h1>{action.title}</h1>
      {action.detail && <p className="student-action-detail">{action.detail}</p>}
      {action.route && <Link className="tx-button" href={txHref(action.route)}>{action.label} <Icon name="arrow" size={17}/></Link>}
      {(activity.error || progress.error) && <div className="student-activity-notice" role="status">No se pudo recuperar toda tu actividad.
        <button type="button" className="tx-link" onClick={activity.retry}>Reintentar</button></div>}
      {children}
    </div>
    <div className="student-action-photo" aria-hidden="true">
      {photo && <img {...heroImageProps(photo)} alt="" fetchPriority="high" loading="eager"
        style={selected ? {objectPosition:"center "+preferences.coverPosition+"%"} : undefined}/>}
    </div>
  </header>;
}

const experiences=[
  ["ensayo","personas","Ensayo general","Resuelve un caso por relevos con dos personas de otros puestos."],
  ["turno","camino","Prueba tu próximo puesto","Toma tres decisiones de un turno de tienda o de logística."],
  ["apoyo","checklist","Mis refuerzos","Practica el paso que te han indicado en una observación."],
  ["novedades","layers","Cambios en mis cursos","Revisa qué ha cambiado en las formaciones que has acreditado."]
];
export function StudentExperiences() {
  return <section className="tx-panel student-experiences">
    <h2>Practicar y repasar</h2>
    <div>{experiences.map(([route,icon,title,detail])=>
      <Link key={route} href={txHref(route)} className="student-experience"><span className="learn-icon"><Icon name={icon} size={19}/></span>
        <span><b>{title}</b><small>{detail}</small></span><Icon name="chevron" size={16}/></Link>)}</div>
  </section>;
}

export function FirstWeek({data}) {
  const person=data.me;
  const required=data.assignments?.[person.id] || [];
  const course=data.courses.find(c=>c.id===required.find(r=>r.status!=="credited")?.courseId);
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Atlantic/Canary"}).format(new Date());
  const assigned=new Set(data.enrollments.filter(r=>r.personId===person.id).map(r=>r.editionId));
  const session=data.editions.filter(e=>assigned.has(e.id) && e.status!=="closed" && e.endDate>=today)
    .sort((a,b)=>a.startDate.localeCompare(b.startDate))[0];
  const steps=[
    {icon:"camino",title:"Conoce tu plan de formación",detail:course?"Una de tus formaciones asignadas es «"+course.title+"».":"Consulta el itinerario de tu puesto y las formaciones disponibles.",
      route:course?"catalogo/"+encodeURIComponent(course.id):"camino",label:course?"Ver la formación":"Ver mi camino"},
    {icon:"convocatorias",title:"Prepara tu primera sesión",detail:session?[session.title,dateLabel(session.startDate,false,session.startPrecision),session.center].filter(Boolean).join(" · "):"Aquí aparecerán la fecha y el lugar cuando tengas una sesión programada.",
      route:session?"convocatorias/"+encodeURIComponent(session.id):"convocatorias",label:session?"Ver la sesión":"Ver mi calendario"},
    {icon:"personas",title:"Conoce cómo trabaja el equipo",detail:"En el ensayo de inventario, tienda, logística y zona comparten sus pistas. Puedes iniciar un caso o unirte a uno abierto.",
      route:"ensayo",label:"Explorar el ensayo"}
  ];
  return <div className="first-week">
    <Link className="tx-link" href={txHref()}><Icon name="back" size={16}/> Inicio</Link>
    <header className="tx-intro"><div><p className="tx-kicker">{[person.position,person.center].filter(Boolean).join(" · ") || "Mi aprendizaje"}</p><h1>Así será tu primera semana</h1>
      {person.manager && <p>Tu responsable es {person.manager}.</p>}</div></header>
    <ol>{steps.map(({icon,title,detail,route,label})=><li className="tx-panel" key={route}>
      <span className="learn-icon"><Icon name={icon} size={21}/></span><div><h2>{title}</h2><p>{detail}</p>
        <Link className="tx-link" href={txHref(route)}>{label} <Icon name="arrow" size={16}/></Link></div></li>)}</ol>
  </div>;
}
