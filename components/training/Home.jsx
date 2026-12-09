"use client";

import Link from "next/link";
import { dateLabel, durationLabel, Empty, Icon, money, Status, txHref } from "./ui";
import { DateTile } from "./DateTile";
import {materialAnchor,videoTime} from "./course-progress";
import {useAppearance} from "./appearance-context";
import {sectionChoices,shortcutLink} from "./appearance-options";
import {StudentHero,StudentExperiences} from "./StudentActivities";
import {useHomeActivity} from "./use-campus-activity";
import "./learning.css";
import "./personal-home.css";

function ActionRow({ href, icon, title, detail }) {
  return <Link className="learn-action" href={href}>
    <span className="learn-icon"><Icon name={icon} size={19} /></span>
    <span><b>{title}</b>{detail && <small>{detail}</small>}</span>
    <Icon name="chevron" size={16} />
  </Link>;
}

function Indicators({ items, label }) {
  return <dl className="learn-indicators" aria-label={label}>
    {items.map(([value, title]) => <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function FeaturedSession({ edition }) {
  return <Link className="learn-feature" href={txHref("convocatorias/" + edition.id)}>
    <small className="learn-feature-label"><Icon name="convocatorias" size={16} />{edition.status === "active" ? "Convocatoria en curso" : "Próxima convocatoria"}</small>
    <strong>{edition.title}</strong>
    <span className="learn-feature-meta">{[edition.status === "active" ? "Hasta el " + dateLabel(edition.endDate, true, edition.endPrecision) : dateLabel(edition.startDate, true, edition.startPrecision), edition.center].filter(Boolean).join(" · ")}</span>
    <span className="learn-feature-link">Ver convocatoria <Icon name="arrow" size={16} /></span>
  </Link>;
}

function FeaturedPath({ path }) {
  const [title, ...parts] = path.title.split(" · ");
  return <Link className="learn-feature" href={txHref("camino")}>
    <small className="learn-feature-label"><Icon name="camino" size={16} />Mi itinerario</small>
    <strong>{title}</strong>
    {parts.length > 0 && <span className="learn-feature-meta">{parts.join(" · ")}</span>}
    {path.total > 0 && <div className="learn-path-progress">
      <progress value={path.completed} max={path.total} aria-label="Cursos acreditados en el itinerario" />
      <span>{path.completed} de {path.total} cursos acreditados</span>
    </div>}
    <span className="learn-feature-link">Ver mi camino <Icon name="arrow" size={16} /></span>
  </Link>;
}

function ContinueVideo({item}) {
  const id=encodeURIComponent(item.materialId);
  const href=txHref("catalogo/"+encodeURIComponent(item.courseId))+"?material="+id+"#"+encodeURIComponent(materialAnchor(item.materialId));
  return <Link className="learn-feature" href={href}>
    <small className="learn-feature-label"><Icon name="play" size={16}/>Continuar donde lo dejé</small>
    <strong>{item.title}</strong>
    <span className="learn-feature-meta">{item.courseTitle}</span>
    <div className="learn-path-progress">
      <progress value={item.seconds} max={item.duration} aria-label="Progreso del vídeo"/>
      <span>{videoTime(item.seconds)} de {videoTime(item.duration)}</span>
    </div>
    <span className="learn-feature-link">Continuar <Icon name="arrow" size={16}/></span>
  </Link>;
}

function LiveLink({ admin }) {
  return <Link className="learn-live" href="/directo">
    <span className="learn-game-mark" aria-hidden="true"><i /><i /><i /><i /></span>
    <span><b>TQ en directo</b><small>{admin ? "Preparar un concurso" : "Ver mis invitaciones"}</small></span>
    <Icon name="arrow" size={18} />
  </Link>;
}

function AgendaPanel({agenda,admin=false}) {
  return <section className="tx-panel learn-panel personal-agenda">
    <div className="learn-panel-head"><h2>{admin ? "Calendario del plan" : "Mis próximas sesiones"}</h2><Link className="tx-link" href={txHref("convocatorias")}>Ver calendario <Icon name="arrow" size={16}/></Link></div>
    {agenda.length ? <ul className="learn-list">{agenda.slice(0,4).map(edition=>
      <li key={edition.id}><Link href={txHref("convocatorias/"+edition.id)} className="learn-session">
        <DateTile date={edition.startDate} precision={edition.startPrecision}/><span><b>{edition.title}</b><small>{[edition.center,edition.trainer].filter(Boolean).join(" · ")}</small></span><Status value={edition.status}/>
      </Link></li>
    )}</ul> : <Empty title="Sin próximas sesiones">{admin ? "Las convocatorias programadas aparecerán aquí." : "Las fechas de tus próximas convocatorias aparecerán aquí."}</Empty>}
  </section>;
}

function LearningLink({icon,title,detail,action,route}) {
  return <Link className="learn-feature personal-learning-link" href={txHref(route)}>
    <span className="personal-block-symbol"><Icon name={icon} size={21}/></span>
    <strong>{title}</strong><span className="learn-feature-meta">{detail}</span>
    <span className="learn-feature-link">{action}<Icon name="arrow" size={16}/></span>
  </Link>;
}

function StudentBlock({type,unfinished,progress,path,agenda}) {
  switch (type) {
    case "continue":
      if (unfinished) return <ContinueVideo item={unfinished}/>;
      if (progress.loading || progress.error) return <section className="tx-panel learn-panel">
        <div className="learn-panel-head"><h2>Continuar donde lo dejé</h2></div>
        {progress.error ? <div className="mg-progress-error" role="status">No se pudo recuperar el progreso. <button className="tx-link" onClick={progress.retry}>Reintentar</button></div> :
          <p className="tx-quiet" role="status">Cargando tu progreso…</p>}
      </section>;
      return <LearningLink icon="play" title="Continuar donde lo dejé" detail="Cuando empieces un vídeo, podrás retomarlo aquí." action="Explorar el catálogo" route="catalogo"/>;
    case "counter":
      return <LearningLink icon="store" title="Modo mostrador" detail="Consulta los pasos de una operación durante tu turno." action="Buscar procedimiento" route="mostrador"/>;
    case "sessions":
      return <AgendaPanel agenda={agenda}/>;
    case "path":
      return path ? <FeaturedPath path={path}/> :
        <LearningLink icon="camino" title="Mi camino" detail="Consulta los itinerarios de tu puesto." action="Ver mi camino" route="camino"/>;
    case "challenges":
      return <LearningLink icon="directo" title="Retos por turnos" detail="Responde al reto o repasa tus respuestas." action="Ver los retos" route="retos"/>;
    case "practice":
      return <LearningLink icon="checklist" title="Validación en tienda" detail="Consulta las prácticas y observaciones de tu tienda." action="Ver prácticas" route="validaciones"/>;
    default:
      return null;
  }
}

function StudentShortcuts({shortcuts,procedures}) {
  const links=shortcuts.flatMap(shortcut=>{
    const item=shortcut.type==="section" ? sectionChoices.find(s=>s.id===shortcut.id) : procedures.find(p=>p.id===shortcut.id);
    if (!item) return [];
    return [{href:shortcutLink(shortcut),label:shortcut.type==="section"?item.label:item.title,icon:shortcut.type==="section"?item.icon:"checklist"}];
  });
  if (!links.length) return null;
  return <nav className="personal-shortcuts" aria-label="Mis accesos rápidos">
    {links.map(({href,label,icon})=><Link key={href} href={href}><Icon name={icon || "arrow"} size={15}/><span>{label}</span></Link>)}
  </nav>;
}

export function Dashboard({ data, admin, user, home, onSessionExpired }) {
  const {preferences,customCover,coverReady,procedures}=useAppearance();
  const {activity,progress}=useHomeActivity(user,home,onSessionExpired);
  const unfinished=progress.items?.find(item=>!item.completed && item.seconds>0);
  const {agenda,featured,pendingCount,overdueCount,path,starter,recommended=[]}=data;
  const name=(user.name || user.email).split(/[ @]/)[0];
  const action=data.hasActiveCourse?{label:"Nueva convocatoria",route:"convocatorias/nueva",icon:"add"}:
    data.hasAnyCourse?{label:"Abrir catálogo",route:"catalogo",icon:"arrow"}:{label:"Crear primera formación",route:"catalogo/nueva",icon:"add"};
  const blockProps={unfinished,progress,path,agenda};
  const adminDescription=data.hasActiveCourse ? "Organiza las sesiones del equipo y revisa las tareas que necesitan tu atención." : "Empieza por el catálogo. Desde cada curso podrás programar sesiones e inscribir a tu equipo.";
  const support=activity.result?.support;
  const supportDetail=support ? (support.peopleNeedingSupport
    ? support.peopleNeedingSupport+(support.peopleNeedingSupport===1?" persona necesita apoyo":" personas necesitan apoyo")+" · "+support.stepsNeedingSupport+(support.stepsNeedingSupport===1?" paso":" pasos")
    : "Ver los pasos observados y los refuerzos") : "Consultar observaciones y refuerzos";

  return <div className="learn-home">
    {admin ? <header className={"learn-hero"+(featured?" learn-hero-split":"")}>
      <div className="learn-hero-copy">
        <span className="learn-section-label">Departamento de Personas{data.prototypeDemo && " · Datos del prototipo"}</span>
        <h1>Plan de <em>formación.</em></h1>
        <p>{adminDescription}</p>
        <div className="learn-hero-actions"><Link className="tx-button learn-primary" href={txHref(action.route)}>{action.label} <Icon name={action.icon} size={17} /></Link>
        </div>
      </div>
      {featured && <FeaturedSession edition={featured}/>}
    </header> : <StudentHero {...{activity,unfinished,progress,data,featured,path,starter,name,preferences,customCover,coverReady}}>
      <StudentShortcuts shortcuts={preferences.shortcuts} procedures={procedures || []}/>
    </StudentHero>}

    <Indicators label={admin ? "Actividad del plan" : "Mi formación en cifras"} items={admin ? [
      [data.peopleCount, "Personas activas"],
      [data.openCount, "Convocatorias abiertas"],
      [pendingCount, "Solicitudes pendientes"],
      [money(data.plannedCost), "Coste previsto"]
    ] : [
      [data.enrollmentCount, "Inscripciones"], [data.accreditedCount, "Acreditaciones"],
      [pendingCount, "Solicitudes pendientes"], [data.accreditedHours.toLocaleString("es-ES") + " h", "Horas acreditadas"]
    ]} />

    {admin ? <div className="learn-grid">
      <div className="learn-side">
        {support?.priorityStep && <section className="tx-panel learn-panel team-support-priority">
          <span className="learn-section-label"><Icon name="checklist" size={16}/> Paso que más apoyo necesita</span>
          <h2>{support.priorityStep.text}</h2><p>{support.priorityStep.courseTitle}</p>
          <Link className="tx-link" href={txHref(support.priorityStep.route)}>Ver quién necesita apoyo <Icon name="arrow" size={16}/></Link>
        </section>}
        <AgendaPanel agenda={agenda} admin/>
      </div>
      <div className="learn-side">
        <section className="tx-panel learn-panel">
          <div className="learn-panel-head"><h2>Gestión del equipo</h2></div>
          <ActionRow href={txHref("acogidas")} icon="camino" title="Onboarding de incorporaciones" detail="Iniciar una acogida o consultar su recorrido"/>
          <ActionRow href={txHref("apoyo")} icon="checklist" title="¿Dónde se atasca el equipo?" detail={supportDetail}/>
            <ActionRow href={txHref("solicitudes")} icon="solicitudes" title="Revisar solicitudes" detail={pendingCount === 0 ? "Todo al día" : pendingCount === 1 ? "1 solicitud pendiente" : pendingCount + " solicitudes pendientes"} />
            {overdueCount > 0 && <ActionRow href={txHref("convocatorias/" + data.firstOverdueId)} icon="checklist" title="Cerrar convocatorias" detail={overdueCount === 1 ? "1 sesión ha llegado a su fecha de fin" : overdueCount + " sesiones han llegado a su fecha de fin"} />}
            <ActionRow href={txHref("personas")} icon="personas" title="Gestionar plantilla" detail="Altas, accesos y expedientes" />
            <ActionRow href="/acceso" icon="camino" title="Acceso de estudiante" detail="Entrar con otra cuenta" />
          <ActionRow href={txHref("retos")} icon="directo" title="Retos por turnos" detail="Publicar un reto y consultar resultados"/>
          <ActionRow href={txHref("ensayo")} icon="personas" title="Ensayo general" detail="Preparar un caso y revisar los relevos entre puestos"/>
          <ActionRow href={txHref("novedades")} icon="layers" title="Cambios en los cursos" detail="Publicar un cambio de procedimiento y su comprobación"/>
          <ActionRow href={txHref("turno")} icon="camino" title="Prueba tu próximo puesto" detail="Explorar las simulaciones de puesto"/>
          <ActionRow href={txHref("ojo-de-joyera")} icon="gem" title="Ojo de joyera" detail="Preparar piezas de práctica y sus etiquetas QR"/>
          <ActionRow href={txHref("escaparate")} icon="store" title="El escaparate de cinco segundos" detail="Subir joyas a la bandeja del equipo y montar una vitrina"/>
          <ActionRow href={txHref("validaciones")} icon="checklist" title="Validación en tienda" detail="Configurar prácticas y ver el seguimiento por centro"/>
        </section>
        <LiveLink admin={admin} />
      </div>
    </div> : <div className="personal-home-panels">
      <div className="personal-home-grid">
        {preferences.homeOrder.map(type=><div className="personal-home-block" data-home-block={type} key={type}><StudentBlock type={type} {...blockProps}/></div>)}
      </div>
      <StudentExperiences/>
      <section className="practice-invites" aria-label="Prácticas de tienda">
        <Link className="practice-invite" href={txHref("ojo-de-joyera")}>
          <img src="/fotos/inicio/mesa-taller-480-5204fec44301.webp" alt="" width="180" height="112" loading="lazy" decoding="async" fetchPriority="low"/>
          <div><h2>Ojo de joyera</h2><p>Amplía la pieza y compara tu marca con la del taller.</p>
            <span>Examinar piezas <Icon name="arrow" size={16}/></span></div>
        </Link>
        <Link className="practice-invite" href={txHref("escaparate")}>
          <img src="/materiales/escaparate/portada.webp" alt="" width="180" height="112" loading="lazy" decoding="async" fetchPriority="low"/>
          <div><h2>El escaparate de cinco segundos</h2><p>Monta una vitrina y descubre qué joya recuerda otra persona.</p>
            <span>Montar mi vitrina <Icon name="arrow" size={16}/></span></div>
        </Link>
      </section>
      <div className="personal-more">
        <Link className="learn-live" href={txHref("expediente")}><span className="learn-icon"><Icon name="award" size={20}/></span><span><b>Mi expediente</b><small>Acreditaciones y solicitudes</small></span><Icon name="arrow" size={18}/></Link>
        <LiveLink admin={false}/>
      </div>
    </div>}
    {recommended.length > 0 && <section className="tx-panel learn-panel learn-recommended">
      <div className="learn-panel-head"><h2>Pensadas para ti</h2><Link className="tx-link" href={txHref("catalogo")}>Ver catálogo <Icon name="arrow" size={16}/></Link></div>
      <div className="learn-recommendations">{recommended.map(({course, source}) =>
        <Link key={course.id} className="learn-recommendation" href={txHref("catalogo/" + course.id)}>
          {recommendationImages[course.id] && <img src={recommendationImages[course.id]} alt="" loading="lazy" />}
          <span><small>{source}</small><b>{course.title}</b><small>{[durationLabel(course.hours),course.modality].join(" · ")}</small></span>
        </Link>)}</div>
    </section>}
  </div>;
}

const recommendationImages = {
  inventarios: "/fotos/mesa-taller.webp", "proto-tie-003": "/fotos/joya-oro.webp", "proto-tra-020": "/fotos/vitrina.webp",
};
