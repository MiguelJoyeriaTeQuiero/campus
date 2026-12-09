"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "../Wordmark";
import { Icon, txHref } from "./ui";
import { OracleCardArt, firstLight } from "./OracleGenerator";
import "./welcome-oracle.css";

function CardBack() {
  return <span className="oracle-face oracle-back" aria-hidden="true">
    <span className="oracle-back-frame">
      {["nw", "ne", "sw", "se"].map(corner =>
        <i key={corner} className={`oracle-corner oracle-corner-${corner}`}/>
      )}
      <span className="oracle-axis"/>
      <span className="oracle-seal"><span className="oracle-isotype"/></span>
      <Wordmark/>
    </span>
  </span>;
}

export function WelcomeOracle({ onDismiss, card, onReveal, onReturn }) {
  const dialogRef = useRef(null);
  const cardRef = useRef(null);
  const notified = useRef(false);
  const [requested, setRequested] = useState(false);
  const [artStatus, setArtStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const revealed = requested && artStatus === "ready";
  const currentCard = card || firstLight;

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    cardRef.current.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (revealed && !notified.current) {
      notified.current = true;
      onReveal?.();
    }
  }, [revealed, onReveal]);

  function reveal() {
    if (revealed) return;
    if (artStatus === "error") {
      setArtStatus("loading");
      setAttempt(n => n + 1);
    }
    setRequested(true);
  }

  return <dialog ref={dialogRef} className="welcome-oracle" aria-labelledby="welcome-oracle-title"
    data-revealed={revealed}
    onCancel={event => { event.preventDefault(); onDismiss(); }}>
    <div className="oracle-toolbar">
      <button type="button" className="oracle-close" aria-label="Cerrar la carta" onClick={onDismiss}>
        <Icon name="close" size={18}/>
      </button>
    </div>
    <div className="oracle-stage">
      <h2 id="welcome-oracle-title">Tu carta de bienvenida</h2>
      <div className="oracle-presence">
        <button ref={cardRef} type="button" className="oracle-card"
          aria-label={revealed ? currentCard.title : "Girar la carta"}
          aria-disabled={revealed || (requested && artStatus === "loading")} onClick={reveal}>
          <span className="oracle-rotor">
            <CardBack/>
            <span className="oracle-face oracle-front" aria-hidden="true">
              <OracleCardArt key={attempt} card={currentCard} original={!card} onLoad={() => setArtStatus("ready")}
                onError={() => setArtStatus("error")}/>
            </span>
          </span>
        </button>
      </div>
      <div className="oracle-footer">
        <p role="status" aria-atomic="true">{revealed ? currentCard.message
          : requested && artStatus === "error" ? "La ilustración no se ha cargado. Pulsa la carta para reintentar."
          : requested ? "Preparando la ilustración…" : "Pulsa la carta para girarla."}</p>
        {revealed && (onReturn
          ? <button className="oracle-return" type="button" onClick={onReturn}>Ver resumen de acogida <Icon name="arrow" size={16}/></button>
          : <Link className="oracle-return" href={txHref("bienvenida")}>Volver a mis primeros pasos <Icon name="arrow" size={16}/></Link>)}
      </div>
    </div>
  </dialog>;
}
