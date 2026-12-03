"use client";

import Link from "next/link";
import { dateLabel, durationLabel, Empty, EnrollmentStatus, Icon, Status, txHref } from "./ui";
import { CareerRecord } from "./CareerRecord";
import { GameHistory } from "./GameHistory";
import { AwardMedal } from "./AwardMedal";
import { Picture } from "./ProfilePicture";
import { CompetencyMap } from "./CompetencyMap";
import { useAppearance } from "./appearance-context";
import { coverStyle, getEarnedBadges } from "./appearance-options";
import { useCampusActivity } from "./use-campus-activity";
import "./learning.css";
import "./personal-home.css";

function PersonalCover({preferences,customCover}) {
  if (preferences.cover==="wave") return null;
  return <span aria-hidden="true" className="personal-cover-art" style={coverStyle(preferences,customCover)}/>;
}

function StudentRecordHeader({person,preferences,customCover,profileImage,favorite}) {
  const initials=(person?.name || "").trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
  return <header className={"learn-hero personal-record-hero"+(preferences.cover!=="wave"?" personal-photo-hero":"")}>
    <PersonalCover preferences={preferences} customCover={customCover}/>
    <div className="personal-record-identity">
      <div className="personal-avatar-wrap">
        <span className="personal-avatar" aria-hidden="true"><Picture image={profileImage} initials={initials}/></span>
        {favorite && <span className="personal-avatar-badge" role="img" aria-label={"Insignia favorita, "+favorite.title} title={favorite.title}><AwardMedal title={favorite.title}/></span>}
      </div>
      <div className="learn-hero-copy">
        {person?.center && <span className="learn-section-label">{person.center}</span>}
        <h1>Mi expediente</h1>
        <p>{[person?.name,person?.position,person?.level].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
    <Link className="tx-button light personal-appearance-link" href={txHref("cuenta/apariencia")}><Icon name="edit" size={16}/> Apariencia</Link>
  </header>;
}

function BadgeDisplay({badges,favorite}) {
  if (!badges.length) return null;
  return <section className="tx-panel personal-showcase">
    <div className="learn-panel-head"><h2>Mi vitrina</h2><Link className="tx-link" href={txHref("cuenta/apariencia")}>Elegir insignias <Icon name="arrow" size={16}/></Link></div>
    <ul className="personal-showcase-list">
      {badges.map(badge=><li key={badge.id}><AwardMedal title={badge.title}/><div>
        <h3>{badge.title}</h3>{badge.description && <p>{badge.description}</p>}
        {favorite?.id===badge.id && <small><Icon name="award" size={14}/> Mi favorita</small>}
      </div></li>)}
    </ul>
  </section>;
}

export function MyRecord({ data,user }) {
  const {preferences,customCover,profileImage}=useAppearance();
  const activity=useCampusActivity(user.id,"record");
  const earned=getEarnedBadges(data.me);
  const featuredBadges=preferences.featuredBadges.map(id=>earned.find(badge=>badge.id===id)).filter(Boolean);
  const favorite=earned.find(badge=>badge.id===preferences.favoriteBadge);
  const mine = data.enrollments.filter(r => r.personId === data.me?.id);
  const requests = data.requests.filter(r => r.personId === data.me?.id);
  const editions = new Map(data.editions.map(e => [e.id, e]));
  const courses = new Map(data.courses.map(c => [c.id, c]));
  const rows = mine.map(row => ({ row, course: courses.get(row.courseId), edition: editions.get(row.editionId) }))
    .sort((a, b) => (b.edition?.startDate || "").localeCompare(a.edition?.startDate || ""));

  return <div className="learn-record">
    <StudentRecordHeader person={data.me} preferences={preferences} customCover={customCover} profileImage={profileImage} favorite={favorite}/>
    <CompetencyMap data={data} competencies={activity.result?.competencies} activitiesLoading={activity.loading} activitiesError={activity.error} onRetry={activity.retry}/>
    <BadgeDisplay badges={featuredBadges} favorite={favorite}/>
    {data.me?.prototypeLearner && <p className="learn-sample-note">Este expediente incluye acreditaciones y solicitudes de ejemplo del itinerario de tienda.</p>}
    <div className="learn-grid">
      <section className="tx-panel learn-panel">
        <div className="learn-panel-head"><h2>Historial de formación</h2><Link className="tx-link" href={txHref("validaciones")}>Mis prácticas en tienda <Icon name="arrow" size={16}/></Link></div>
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
