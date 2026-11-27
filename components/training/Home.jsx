"use client";

import Link from "next/link";
import { dateLabel, durationLabel, Empty, EnrollmentStatus, Icon, Intro, money, Status, txHref } from "./ui";
import { CareerRecord } from "./CareerRecord";
import { GameHistory } from "./GameHistory";
import { DateTile } from "./Editions";
import "./learning.css";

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

function LiveLink({ admin }) {
  return <Link className="learn-live" href="/directo">
    <span className="learn-game-mark" aria-hidden="true"><i /><i /><i /><i /></span>
    <span><b>TQ en directo</b><small>{admin ? "Preparar un concurso" : "Ver mis invitaciones"}</small></span>
    <Icon name="arrow" size={18} />
  </Link>;
}

export function Dashboard({ data, admin, user }) {
  const mine = data.enrollments.filter(row => row.personId === data.me?.id);
  const assigned = new Set(mine.map(row => row.editionId));
  const open = data.editions.filter(e => e.status !== "closed" && (admin || assigned.has(e.id)))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Atlantic/Canary" });
  const agenda = open.filter(e => e.endDate >= day);
  const featured = agenda.find(e => e.status === "active") || agenda[0];
  const pending = data.requests.filter(r => r.status === "pending" && (admin || r.personId === data.me?.id));
  const overdue = open.filter(e => e.endDate <= day);
  const courses = data.courses.filter(c => c.active !== false);
  const achieved = mine.filter(r => r.accredited);
  const accreditedHours = achieved.reduce((total, r) => total + Number(data.editions.find(e => e.id === r.editionId)?.hours ?? data.courses.find(c => c.id === r.courseId)?.hours ?? 0), 0);
  const name = (user.name || user.email).split(/[ @]/)[0];
  const taskCourse = data.courses.find(c => c.id === featured?.courseId);
  const practice = featured?.status === "active" && taskCourse?.hasPractice;
  const assignedCourses=data.assignments?.[data.me?.id];
  const officialPath=assignedCourses?.length ? {title:data.me.position || "Formación obligatoria",total:assignedCourses.length,completed:assignedCourses.filter(r=>r.status==="credited").length} : null;
  const path = officialPath || data.pathways.find(p => p.completed < p.total) || data.pathways[0];
  const recommended = (data.me?.career?.recommendations || []).map(([courseId, source]) => ({
    course: data.courses.find(c => c.id === courseId && c.active), source,
  })).filter(item => item.course);

  let action = { label: "Explorar catálogo", route: "catalogo", icon: "arrow" };
  if (admin && courses.length) action = { label: "Nueva convocatoria", route: "convocatorias/nueva", icon: "add" };
  else if (admin && !data.courses.length) action = { label: "Crear primera formación", route: "catalogo/nueva", icon: "add" };
  else if (admin) action.label = "Abrir catálogo";
  else if (practice) action = { label: "Abrir mi cuaderno", route: "practica/" + taskCourse.id, icon: "arrow" };
  else if (featured) action = { label: "Ver mi convocatoria", route: "convocatorias/" + featured.id, icon: "arrow" };

  else if (officialPath) action = {label:"Ver mi formación asignada",route:"camino",icon:"camino"};

  const actionCard = admin ? (featured && <FeaturedSession edition={featured} />) : (path && <FeaturedPath path={path} />);
  const adminDescription = courses.length ? "Organiza las sesiones del equipo y revisa las tareas que necesitan tu atención." : "Empieza por el catálogo. Desde cada curso podrás programar sesiones e inscribir a tu equipo.";
  const when = featured?.status === "active" ? "Hasta el " + dateLabel(featured.endDate, true, featured.endPrecision) : dateLabel(featured?.startDate, true, featured?.startPrecision);
  const employeeDescription = featured ? [featured.title, featured.center, when].filter(Boolean).join(" · ") : officialPath ? `Tienes ${officialPath.total-officialPath.completed} formaciones pendientes en tu itinerario.` : "Explora el catálogo y solicita la formación que encaje con tu puesto.";

  return <div className="learn-home">
    <header className={"learn-hero" + (actionCard ? " learn-hero-split" : "")}>
      <div className="learn-hero-copy">
        <span className="learn-section-label">{admin ? "Departamento de Personas" : "Mi aprendizaje"}{(data.prototypeDemo || data.me?.prototypeLearner) && " · Datos del prototipo"}</span>
        <h1>{admin ? <>Plan de <em>formación.</em></> : <>Hola, <em>{name}.</em></>}</h1>
        {!admin && featured && <span className="learn-course-label">{featured.status === "active" ? "Tu formación en curso" : "Tu próxima formación"}</span>}
        <p>{admin ? adminDescription : employeeDescription}</p>
        <Link className="tx-button learn-primary" href={txHref(action.route)}>{action.label} <Icon name={action.icon} size={17} /></Link>
      </div>
      {actionCard}
    </header>

    <Indicators label={admin ? "Actividad del plan" : "Mi formación en cifras"} items={admin ? [
      [data.people.filter(p => p.active !== false).length, "Personas activas"],
      [open.length, "Convocatorias abiertas"],
      [pending.length, "Solicitudes pendientes"],
      [money(data.budget?.planned), "Coste previsto"]
    ] : [
      [mine.length, "Inscripciones"], [achieved.length, "Acreditaciones"],
      [pending.length, "Solicitudes pendientes"], [accreditedHours.toLocaleString("es-ES") + " h", "Horas acreditadas"]
    ]} />

    <div className="learn-grid">
      <section className="tx-panel learn-panel">
        <div className="learn-panel-head"><h2>{admin ? "Calendario del plan" : "Mis próximas sesiones"}</h2><Link className="tx-link" href={txHref("convocatorias")}>Ver calendario <Icon name="arrow" size={16} /></Link></div>
        {agenda.length ? <ul className="learn-list">{agenda.slice(0, 4).map(e =>
          <li key={e.id}><Link href={txHref("convocatorias/" + e.id)} className="learn-session">
            <DateTile date={e.startDate} precision={e.startPrecision} /><span><b>{e.title}</b><small>{[e.center, e.trainer].filter(Boolean).join(" · ")}</small></span><Status value={e.status} />
          </Link></li>
        )}</ul> : <Empty title="Sin próximas sesiones">{admin ? "Las convocatorias programadas aparecerán aquí." : "Las fechas de tus próximas convocatorias aparecerán aquí."}</Empty>}
      </section>
      <div className="learn-side">
        <section className="tx-panel learn-panel">
          <div className="learn-panel-head"><h2>{admin ? "Gestión del equipo" : "Mi espacio"}</h2></div>
          {admin ? <>
            <ActionRow href={txHref("solicitudes")} icon="solicitudes" title="Revisar solicitudes" detail={pending.length === 0 ? "Todo al día" : pending.length === 1 ? "1 solicitud pendiente" : pending.length + " solicitudes pendientes"} />
            {overdue.length > 0 && <ActionRow href={txHref("convocatorias/" + overdue[0].id)} icon="checklist" title="Cerrar convocatorias" detail={overdue.length === 1 ? "1 sesión ha llegado a su fecha de fin" : overdue.length + " sesiones han llegado a su fecha de fin"} />}
            <ActionRow href={txHref("personas")} icon="personas" title="Gestionar plantilla" detail="Altas, accesos y expedientes" />
            <ActionRow href="/acceso" icon="camino" title="Acceso de estudiante" detail="Entrar con otra cuenta" />
          </> : <>
            <ActionRow href={txHref("camino")} icon="camino" title="Mi camino" detail={data.me?.level || "Itinerarios de mi puesto"} />
            <ActionRow href={txHref("expediente")} icon="award" title="Mi expediente" detail="Acreditaciones y solicitudes" />
          </>}
        </section>
        <LiveLink admin={admin} />
      </div>
    </div>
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

export function MyRecord({ data }) {
  const mine = data.enrollments.filter(r => r.personId === data.me?.id);
  const requests = data.requests.filter(r => r.personId === data.me?.id);
  const editions = new Map(data.editions.map(e => [e.id, e]));
  const courses = new Map(data.courses.map(c => [c.id, c]));
  const rows = mine.map(row => ({ row, course: courses.get(row.courseId), edition: editions.get(row.editionId) }))
    .sort((a, b) => (b.edition?.startDate || "").localeCompare(a.edition?.startDate || ""));

  return <div className="learn-record">
    <Intro eyebrow={data.me?.center} title="Mi expediente" description={[data.me?.name, data.me?.position, data.me?.level].filter(Boolean).join(" · ")} />
    {data.me?.prototypeLearner && <p className="learn-sample-note">Este expediente incluye acreditaciones y solicitudes de ejemplo del itinerario de tienda.</p>}
    <div className="learn-grid">
      <section className="tx-panel learn-panel">
        <div className="learn-panel-head"><h2>Historial de formación</h2></div>
        {rows.length ? <ul className="learn-list">{rows.map(({ row, course, edition }) =>
          <li key={row.id}><Link className="learn-session" href={txHref("catalogo/" + row.courseId)}>
            <span className="learn-icon"><Icon name={row.accredited ? "award" : "catalogo"} size={19} /></span>
            <span><b>{course?.title || edition?.title}</b><small>{[edition && dateLabel(edition.startDate,false,edition.startPrecision), durationLabel(edition?.hours ?? course?.hours), row.attendance != null && "Asistencia " + row.attendance + " %", row.expiresOn && "Válida hasta el " + dateLabel(row.expiresOn,false,edition?.endPrecision)].filter(Boolean).join(" · ")}</small></span>
            <EnrollmentStatus row={row} edition={edition} />
          </Link></li>
        )}</ul> : <Empty title="Aún no tienes inscripciones" />}
      </section>
      <section className="tx-panel learn-panel">
        <div className="learn-panel-head"><h2>Mis solicitudes</h2></div>
        {requests.length ? <ul className="learn-list">{requests.map(r => <li key={r.id} className="learn-request">
          <span><b>{courses.get(r.courseId)?.title || "Formación solicitada"}</b><small>{r.decisionNote || r.reason}</small></span><Status value={r.status} />
        </li>)}</ul> : <Empty title="Sin solicitudes"><Link className="tx-link" href={txHref("catalogo")}>Explorar el catálogo</Link></Empty>}
      </section>
    </div>
    <CareerRecord person={data.me} courses={data.courses} />
    <GameHistory />
  </div>;
}
