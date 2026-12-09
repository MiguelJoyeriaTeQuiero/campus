"use client";

import { useState } from "react";
import { Button, ErrorBox, Field, Icon, Status } from "./ui";
import { OracleGenerator, createOracleCard } from "./OracleGenerator";
import "./onboarding-desk.css";

const sessionDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Atlantic/Canary"
});

export function OnboardingDesk({ sessions = [], onStart, onResume, onReview, busy, error, local = false }) {
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [card, setCard] = useState(() => createOracleCard());

  function start(event) {
    event.preventDefault();
    if (!busy) onStart({ name: name.trim(), position: position.trim(), card });
  }

  return <div className="od-desk">
    <form onSubmit={start} aria-label="Crear onboarding">
      <fieldset className="od-create" disabled={busy}>
        <legend className="od-sr">Preparar la jornada de acogida</legend>
        <section className="od-intake">
          <div className="od-intake-copy">
            <p className="od-department">Departamento de Personas</p>
            <h1>Crear <em>onboarding.</em></h1>
            <p className="od-intro">Prepara la bienvenida y recorre la jornada junto a la persona que se incorpora.</p>
          </div>
          <div className="od-fields">
            <Field label="Nombre y apellidos">
              <input name="name" value={name} onChange={event => setName(event.target.value)} autoComplete="off"
                required pattern={".*\\S.*"} maxLength={120} />
            </Field>
            <Field label="Puesto">
              <input name="position" value={position} onChange={event => setPosition(event.target.value)} autoComplete="off"
                required pattern={".*\\S.*"} maxLength={120} />
            </Field>
          </div>
          <div className="od-intake-actions">
            <ErrorBox message={error}/>
            <Button type="submit" disabled={busy}>Iniciar onboarding <Icon name="arrow" size={16}/></Button>
            {sessions.length > 0 && <a className="tx-link" href="#od-history-heading">Ir al historial <Icon name="down" size={15}/></a>}
            <a className="tx-link od-jump" href="#od-generator">Personalizar la carta <Icon name="down" size={15}/></a>
          </div>
        </section>
        <div className="tx-panel od-generator" id="od-generator">
          <OracleGenerator card={card} onChange={setCard}/>
        </div>
      </fieldset>
    </form>

    <section className="tx-panel od-history" aria-labelledby="od-history-heading">
      <h2 id="od-history-heading" tabIndex={-1}>Historial de acogidas</h2>
      {local && <p className="od-local-note">Las acogidas de este archivo se guardan en este navegador.</p>}
      {sessions.length === 0
        ? <p className="od-empty">{busy ? "Cargando acogidas…" : "Cuando inicies la primera jornada, aparecerá aquí para que puedas retomarla o consultar su resumen."}</p>
        : <ul>{sessions.map(session => {
          const finished = session.status === "completed";
          return <li key={session.id}>
            <div className="od-person">
              <strong>{session.name}</strong>
              <span>{session.position}</span>
            </div>
            <div className="od-session-meta">
              <Status tone={finished ? "accredited" : "active"}>{finished ? "Finalizado" : "En curso"}</Status>
              <time dateTime={session.startedAt}>{sessionDate.format(new Date(session.startedAt))}</time>
            </div>
            <div className="od-session-actions">
              {!finished && <Button variant="light" onClick={() => onResume(session)} disabled={busy}>Continuar <Icon name="arrow" size={15}/></Button>}
              <button type="button" className="tx-link" onClick={() => onReview(session)} disabled={busy}>
                Ver resumen <Icon name="chevron" size={15}/>
              </button>
            </div>
          </li>;
        })}</ul>}
    </section>
  </div>;
}
