"use client";

import {Button, Field, Icon} from "./ui";
import "./welcome-jewels.css";

export const welcomeJewels = [
  {id: "alianza", label: "Una alianza", image: "/materiales/escaparate/alianza-mini.webp"},
  {id: "aros", label: "Unos aros", image: "/materiales/escaparate/aros-mini.webp"},
  {id: "pulsera", label: "Una pulsera", image: "/materiales/escaparate/pulsera-mini.webp"},
  {id: "colgante", label: "Un colgante", image: "/materiales/escaparate/colgante-mini.webp"}
];

export function WelcomeJewelChoice({choice, setChoice, other, setOther, reason, setReason, onNext, onSkip}) {
  const selected = welcomeJewels.find(piece => piece.id === choice);
  const prompt = selected ? `He elegido ${selected.label.toLowerCase()} porque…` : "La he elegido porque…";

  function submit(event) {
    event.preventDefault();
    onNext();
  }

  return <form className="welcome-jewel-picker" onSubmit={submit}>
    <fieldset className="welcome-jewels welcome-jewel-tray">
      <legend>Elige tu joya</legend>
      <div className="welcome-jewel-grid">
        {welcomeJewels.map(({id, label, image}) =>
          <label key={id} className="welcome-jewel-card">
            <input type="radio" name="jewel" value={id} checked={choice === id} onChange={() => setChoice(id)} required />
            <span className="welcome-jewel-print">
              <img src={image} alt="" width="220" height="220" />
              <span className="welcome-jewel-caption">
                <span>{label}</span>
                <span className="welcome-jewel-mark" aria-hidden="true"><Icon name="check" size={14} /></span>
              </span>
            </span>
          </label>
        )}
      </div>
      <label className="welcome-jewel-own">
        <input type="radio" name="jewel" value="otra" checked={choice === "otra"} onChange={() => setChoice("otra")} required />
        <span>Otra joya</span>
      </label>
    </fieldset>
    {choice === "otra" && <Field label="¿Qué joya tienes en mente?">
      <input value={other} onChange={event => setOther(event.target.value)} required pattern={".*\\S.*"} maxLength={100} />
    </Field>}
    <Field label={<>¿Por qué te representa? <small>(opcional)</small></>}>
      <textarea rows={2} placeholder={prompt} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} />
    </Field>
    <div className="tx-actions">
      <Button type="submit">Continuar <Icon name="arrow" size={16} /></Button>
      <button type="button" className="tx-link" onClick={onSkip}>Lo contaré en persona</button>
    </div>
  </form>;
}
