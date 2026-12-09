"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Icon, txHref } from "./ui";
import { WelcomeActivity } from "./WelcomeActivity";
import { WelcomeJewelChoice } from "./WelcomeJewelChoice";
import { WelcomeOracle } from "./WelcomeOracle";
import { emptyWelcomeProgress, welcomeStageLabels } from "../../shared/welcome-content.mjs";
import "./welcome-day.css";

const workshop = "/fotos/inicio/taller-joyero-768-9d806447f3df.webp";
const workbench = "/fotos/inicio/mesa-taller-480-5204fec44301.webp";
const store = "/fotos/inicio/vitrina-480-ae7f7c4277f0.webp";

const stages = [
  { photo: workshop, title: <><span className="welcome-premise">Si fueras una joya,</span>{" "}<em>¿qué serías?</em></>,
    intro: "Elige la pieza que te representa. Empezaremos la jornada con la historia que hay detrás de tu elección." },
  { photo: workbench, title: <>La historia de <em>Te Quiero.</em></>,
    intro: "Escuchad cómo empezó Te Quiero y compartid qué significa hoy esa historia en el mostrador." },
  { photo: store, title: <>Un café <em>en compañía.</em></>,
    intro: "Acércate a alguien con quien todavía no hayas hablado. Tenéis una pregunta para romper el hielo." },
  { photo: workbench, title: <>Tu acceso a <em>Factorial.</em></>,
    intro: "Haz tu primer recorrido por Factorial con la persona que guía la sesión. Puedes ir marcando lo que ya has probado." },
  { photo: store, title: <>Ponle cara <em>al equipo.</em></>,
    intro: "Recorred las oficinas y conoced a las personas con las que trabajaréis desde tienda." },
  { photo: workshop, title: <>Tu primera <em>semana.</em></>,
    intro: "Antes de volver a tienda, concreta con quien te acompaña qué ocurrirá después." },
  { photo: workshop, title: <>Antes de <em>despedirnos.</em></>,
    intro: "Podéis dedicar quince minutos al cierre. Al terminar la jornada recibirás el dosier de acogida." }
];

function Agenda({ index, completed, onGo }) {
  return <nav className="welcome-agenda" aria-label="La jornada">
    <div className="welcome-agenda-heading">
      <h2>La jornada</h2>
      <span aria-label={`Etapa ${index + 1} de ${stages.length}`}>{index + 1} / {stages.length}</span>
    </div>
    <ol>{welcomeStageLabels.map((label, i) => <li key={label}>
      <button type="button" onClick={() => onGo(i)} aria-current={index === i ? "step" : undefined}>
        <span className="welcome-stop" aria-hidden="true">{completed.includes(i) ? <Icon name="check" size={14}/> : i + 1}</span>
        <span>{label}{completed.includes(i) && <span className="welcome-vh">, etapa recorrida</span>}</span>
      </button>
    </li>)}</ol>
    <label className="welcome-jump">
      <span className="welcome-vh">Ir a una etapa</span>
      <select value={index} onChange={event => onGo(Number(event.target.value))}>
        {welcomeStageLabels.map((label, i) => <option value={i} key={label}>{i + 1}. {label}</option>)}
      </select>
      <Icon name="down" size={16}/>
    </label>
  </nav>;
}

export function WelcomeDay({ session, onProgress, onExit }) {
  const [localProgress, setLocalProgress] = useState(emptyWelcomeProgress);
  const progress = session?.progress ?? localProgress;
  const { stage: index, completed, choice, other, reason } = progress;
  const [oracleOpen, setOracleOpen] = useState(false);
  const heading = useRef(null);
  const previous = useRef(index);
  const stage = stages[index];

  useEffect(() => {
    if (previous.current === index) return;
    previous.current = index;
    const node = heading.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    const hero = node.closest("header");
    if (hero.getBoundingClientRect().top < 70) hero.scrollIntoView({ block: "start" });
  }, [index]);

  function change(patch, status) {
    if (session) onProgress({ ...progress, ...patch }, status);
    else setLocalProgress(previousProgress => ({ ...previousProgress, ...patch }));
  }

  function completeStage(patch, status) {
    change({ ...patch, completed: completed.includes(index) ? completed : [...completed, index] }, status);
  }

  function finish(event) {
    event.currentTarget.focus({ preventScroll: true });
    completeStage({}, "completed");
    setOracleOpen(true);
  }

  return <div className="welcome-day">
    {session
      ? <div className="welcome-session-heading">
        <button type="button" className="tx-back welcome-back" onClick={() => onExit("panel")}><Icon name="back" size={16}/> Volver al panel</button>
        <p><strong>{session.name}</strong><span>{session.position}</span></p>
      </div>
      : <Link href={txHref("bienvenida")} className="tx-back welcome-back"><Icon name="back" size={16}/> Mis primeros pasos</Link>}
    <header className="welcome-hero">
      <div className="welcome-hero-copy">
        <p className="welcome-edition">Jornada de acogida</p>
        <h1 ref={heading} tabIndex={-1}>{stage.title}</h1>
        <p className="welcome-intro">{stage.intro}</p>
      </div>
      <div className="welcome-hero-art" aria-hidden="true">
        <img key={stage.photo} src={stage.photo} alt="" width="768" height="337" fetchPriority="high"/>
      </div>
    </header>
    <div className="welcome-layout">
      <Agenda index={index} completed={completed} onGo={stage => change({ stage })}/>
      <section className="tx-panel welcome-content" aria-label={welcomeStageLabels[index]}>
        {index === 0 && <WelcomeJewelChoice choice={choice} other={other} reason={reason}
          setChoice={value => change({ choice: value, sharedInPerson: false })}
          setOther={value => change({ other: value })} setReason={value => change({ reason: value })}
          onNext={() => completeStage({ stage: 1, sharedInPerson: false })}
          onSkip={() => completeStage({ stage: 1, sharedInPerson: true, choice: "", other: "", reason: "" })}/>}
        <WelcomeActivity progress={progress} onChange={change}/>
        {index > 0 && <div className="tx-actions welcome-controls">
          {index === stages.length - 1
            ? <Button onClick={finish} aria-haspopup="dialog">Terminar <Icon name="check" size={16}/></Button>
            : <Button onClick={() => completeStage({ stage: index + 1 })}>Continuar <Icon name="arrow" size={16}/></Button>}
          <button type="button" className="tx-link" onClick={() => change({ stage: index - 1 })}>Anterior</button>
        </div>}
      </section>
    </div>
    {oracleOpen && <WelcomeOracle card={session?.card} onDismiss={() => {
      setOracleOpen(false);
      if (session) onExit("summary");
    }}
      onReveal={() => change({ revealed: true }, "completed")}
      onReturn={session ? () => onExit("summary") : undefined}/>}
  </div>;
}
