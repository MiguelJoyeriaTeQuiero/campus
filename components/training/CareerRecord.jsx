import Link from "next/link";
import { AwardMedal } from "./AwardMedal";
import { Icon, txHref } from "./ui";
import "./career.css";

function CareerSection({ title, expanded = false, children }) {
  return <details className="career-section" open={expanded}>
    <summary>{title}<Icon name="down" size={18}/></summary>
    <div className="career-section-body">{children}</div>
  </details>;
}

export function CareerRecord({ person, courses }) {
  const career = person?.career;
  if (!career || !Object.keys(career).length) return null;
  const recommended = (career.recommendations || [])
    .map(([id, source]) => [courses.find(course => course.id === id), source])
    .filter(([course]) => course);

  return <section className="tx-panel career-panel">
    <header className="career-heading">
      <h2>Desarrollo profesional</h2>
      {career.since && <p>{career.since}</p>}
      {career.priorLearning && <p>{career.priorLearning}</p>}
    </header>
    {(career.next || career.points != null) && <dl className="tx-properties career-facts">
      {career.next && <div><dt>Siguiente puesto</dt><dd>{career.next}</dd></div>}
      {career.points != null && <div><dt>Puntos de compromiso</dt><dd>{career.points}</dd></div>}
    </dl>}
    {career.awards?.length > 0 && <CareerSection title="Insignias conseguidas" expanded>
      <ul className="career-awards">
        {career.awards.map(([title, detail]) => <li className="career-award" key={title}>
          <AwardMedal title={title}/>
          <div><h3>{title}</h3>{detail && <p>{detail}</p>}
            {title==="Ojo de joyera" && <Link className="tx-link" href={txHref("ojo-de-joyera")}>Examinar las piezas <Icon name="arrow" size={14}/></Link>}
          </div>
        </li>)}
      </ul>
    </CareerSection>}
    {career.knowledge?.length > 0 && <CareerSection title="Conocimientos del puesto">
      <dl className="tx-properties">{career.knowledge.map(([label, status]) =>
        <div key={label}><dt>{label}</dt><dd>{status}</dd></div>)}</dl>
    </CareerSection>}
    {career.performance?.length > 0 && <CareerSection title="Desempeño y productividad">
      <dl className="tx-properties">{career.performance.map(([label, first, last, goal]) =>
        <div key={label}><dt>{label}</dt><dd>Segundo semestre 2025 · {first}<br/>Primer semestre 2026 · {last}<br/>Objetivo · {goal}</dd></div>)}</dl>
    </CareerSection>}
    {career.agreements?.length > 0 && <CareerSection title="Acuerdos de seguimiento">
      <ul className="career-agreements">{career.agreements.map(item => <li key={item}>{item}</li>)}</ul>
    </CareerSection>}
    {recommended.length > 0 && <CareerSection title="Formaciones recomendadas">
      {recommended.map(([course, source]) => <Link key={course.id} className="tx-list-row" href={txHref("catalogo/" + course.id)}>
        <span><b>{course.title}</b><small>{source}</small></span><Icon name="chevron" size={16}/>
      </Link>)}
    </CareerSection>}
  </section>;
}
