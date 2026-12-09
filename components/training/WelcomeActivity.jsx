"use client";

import { Icon } from "./ui";
import { welcomeJewels } from "./WelcomeJewelChoice";
import { welcomeChecklists, welcomeCoffeePrompts } from "../../shared/welcome-content.mjs";
import "./welcome-activity.css";

function HistoryActivity({ answer, onAnswer }) {
  return <section className="welcome-activity">
    <h2>Dinámica de tiendas</h2>
    <fieldset className="welcome-history">
      <legend>Antes de recomendar una joya, escuchamos. Cada joya tiene una historia detrás.</legend>
      <div className="welcome-history-options">
        {["Verdadero", "Falso"].map(label =>
          <label key={label}>
            <input type="radio" name="history" checked={answer === label} onChange={() => onAnswer(label)} />
            <span>{label}</span>
          </label>
        )}
      </div>
    </fieldset>
    <div role="status" className="welcome-activity-feedback">
      {answer && <p><strong>{answer === "Verdadero" ? "Así es." : "La respuesta es verdadero."}</strong>{" "}
        Escuchar a la persona nos ayuda a entender la historia que hay detrás de su elección.</p>}
    </div>
    <div className="welcome-activity-note">
      <h3>Conversad en grupo</h3>
      <p>¿Cuál de nuestros valores pones más en práctica detrás del mostrador?</p>
    </div>
    <details className="welcome-group-format">
      <summary>Cómo es la dinámica completa <Icon name="down" size={16} /></summary>
      <p>En grupo trabajaréis seis preguntas de verdadero o falso, tres abiertas, cuatro de opción múltiple y una frase final.</p>
    </details>
  </section>;
}

function CoffeeBreak({ prompt, nextPrompt }) {
  return <section className="welcome-activity">
    <div className="welcome-coffee-card">
      <h2>Para romper el hielo</h2>
      <p className="welcome-coffee-prompt" aria-live="polite" aria-atomic="true">{welcomeCoffeePrompts[prompt]}</p>
      <button type="button" className="tx-link" onClick={nextPrompt}>Otra pregunta <Icon name="arrow" size={16} /></button>
    </div>
    <div className="welcome-activity-note">
      <h3>A la vuelta</h3>
      <p>Retomaremos la jornada con Factorial. Si tienes alguna duda sobre tu acceso, tráela a la sesión.</p>
    </div>
  </section>;
}

function TaskChecklist({ tasks, checked, onCheck }) {
  const completed = tasks.items.filter(item => checked[item]).length;
  return <section className="welcome-activity">
    <fieldset className="welcome-tasks">
      <legend><h2>{tasks.title}</h2></legend>
      <div className="welcome-task-count">
        <p>Marca lo que ya has hecho.</p>
        <span aria-live="polite">{completed} de {tasks.items.length}</span>
      </div>
      {tasks.items.map(item => <label key={item} className="welcome-task">
        <input type="checkbox" checked={Boolean(checked[item])} onChange={event => onCheck(item, event.target.checked)} />
        <span>{item}</span>
      </label>)}
    </fieldset>
  </section>;
}

function ClosingActivity({ choice, other, reason }) {
  const jewel = welcomeJewels.find(item => item.id === choice);
  const title = choice === "otra" ? other.trim() : jewel?.label;
  return <section className="welcome-activity">
    {title && <div className="welcome-connection">
      {jewel
        ? <img src={jewel.image} width="120" height="120" alt="" />
        : <span className="welcome-connection-mark"><Icon name="gem" size={32} /></span>}
      <div>
        <p>La joya que te representa</p>
        <h2>{title}</h2>
        {reason.trim() && <blockquote>«{reason.trim()}»</blockquote>}
      </div>
    </div>}
    <div className="welcome-activity-note">
      <h2>Última ronda</h2>
      <p>Si te apetece, comparte algo que te llevas del encuentro y una duda que quieras resolver. La persona que conduce la jornada te entregará el dosier.</p>
    </div>
  </section>;
}

export function WelcomeActivity({ progress, onChange }) {
  const { stage: index, answer, prompt, checked, choice, other, reason } = progress;
  if (index === 1) return <HistoryActivity answer={answer} onAnswer={value => onChange({ answer: value })} />;
  if (index === 2) return <CoffeeBreak prompt={prompt} nextPrompt={() => onChange({ prompt: (prompt + 1) % welcomeCoffeePrompts.length })} />;
  if (welcomeChecklists[index]) return <TaskChecklist tasks={welcomeChecklists[index]} checked={checked}
    onCheck={(item, value) => onChange({ checked: { ...checked, [item]: value } })} />;
  if (index === 6) return <ClosingActivity choice={choice} other={other} reason={reason} />;
  return null;
}
