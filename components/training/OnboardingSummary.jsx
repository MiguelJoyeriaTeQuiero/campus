"use client";

import { useState } from "react";
import { welcomeStageLabels, welcomeChecklists, welcomeCoffeePrompts } from "../../shared/welcome-content.mjs";
import { OracleCardArt } from "./OracleGenerator";
import { WelcomeOracle } from "./WelcomeOracle";
import { welcomeJewels } from "./WelcomeJewelChoice";
import { Button, Icon } from "./ui";
import "./onboarding-summary.css";

const when = new Intl.DateTimeFormat("es-ES", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Atlantic/Canary"
});

function StageRecord({ index, progress, card }) {
  const completed = progress.completed.includes(index);
  const checklist = welcomeChecklists[index];
  if (checklist) {
    return <ul className="oh-checks">{checklist.items.map(item => <li key={item}>
      <span className={progress.checked[item] ? "oh-done" : "oh-unmarked"}>
        <Icon name={progress.checked[item] ? "check" : "clock"} size={14}/>
        <span className="welcome-vh">{progress.checked[item] ? "Marcado" : "Pendiente"} · </span>
      </span>{item}
    </li>)}</ul>;
  }
  if (index === 0) {
    if (progress.sharedInPerson) return <p>La persona eligió presentarse en voz alta.</p>;
    const piece = progress.choice === "otra" ? progress.other : welcomeJewels.find(jewel => jewel.id === progress.choice)?.label;
    return <>{piece && <p><b>{piece}</b></p>}{progress.reason && <blockquote>«{progress.reason}»</blockquote>}
      {!piece && !progress.reason && <p>Sin elección registrada.</p>}</>;
  }
  if (index === 1) return <p>{progress.answer ? "Respondió «" + progress.answer + "» en la dinámica de tiendas." : "Sin respuesta registrada en la dinámica de tiendas."}</p>;
  if (index === 2) return <p>{completed || progress.stage === 2 || progress.prompt > 0
    ? "La pregunta mostrada fue «" + welcomeCoffeePrompts[progress.prompt] + "»." : "Sin actividad registrada en la pausa."}</p>;
  return <p>{card.title} · {progress.revealed ? "Carta revelada" : "Pendiente de revelar"}</p>;
}

export function OnboardingSummary({ session, onBack, onResume, onReveal }) {
  const [showCard, setShowCard] = useState(false);
  const { progress, card } = session;
  const finished = session.status === "completed";
  return <div className="oh-summary">
    <button type="button" className="tx-back" onClick={onBack}><Icon name="back" size={16}/> Panel de acogidas</button>
    <header className="oh-heading">
      <p className="tx-kicker">Resumen de la acogida</p>
      <h1>{session.name}</h1>
      <p>{session.position}</p>
      <div className="oh-meta">
        <strong>{finished ? "Finalizado" : "En curso"}</strong>
        <span>Inicio · {when.format(new Date(session.startedAt))}</span>
        {session.finishedAt && <span>Cierre · {when.format(new Date(session.finishedAt))}</span>}
      </div>
    </header>
    <div className="oh-layout">
      <section className="tx-panel oh-stages">
        <header><h2>Recorrido de la jornada</h2><span>{progress.completed.length} de {welcomeStageLabels.length} etapas completadas</span></header>
        <ol>{welcomeStageLabels.map((label, index) => {
          const done = progress.completed.includes(index);
          return <li key={label}>
            <span className={"oh-stop" + (done ? " oh-done" : "")} aria-hidden="true">{done ? <Icon name="check" size={16}/> : index + 1}</span>
            <div><h3>{label}</h3>
              <span className="oh-step-status">{done ? "Completada" : !finished && progress.stage === index ? "Etapa actual" : "Sin completar"}</span>
              <StageRecord index={index} progress={progress} card={card}/>
            </div>
          </li>;
        })}</ol>
      </section>
      <aside className="tx-panel oh-card">
        <h2>Carta asignada</h2>
        <div className="oh-art"><OracleCardArt card={card}/></div>
        <p>{card.message}</p>
        {finished ? <Button variant="light" onClick={() => setShowCard(true)}>{progress.revealed ? "Ver la carta" : "Revelar carta"} <Icon name="gem" size={16}/></Button>
          : <Button onClick={onResume}>Continuar onboarding <Icon name="arrow" size={16}/></Button>}
      </aside>
    </div>
    {showCard && <WelcomeOracle card={card} onDismiss={() => setShowCard(false)} onReturn={() => setShowCard(false)}
      onReveal={() => { if (!progress.revealed) onReveal(); }}/>}
  </div>;
}
