"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty, ErrorBox, Icon } from "./ui";
import "./learning.css";

const sessionDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });

export function GameHistory() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const response = await fetch("/api/game/mine", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw Error("No se pudieron cargar las partidas.");
        const result = await response.json();
        setSessions(result.sessions || []);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, [attempt]);

  return <section className="tx-panel learn-panel">
    <div className="learn-panel-head">
      <div><div className="learn-section-label">TQ en directo</div><h2>Mis partidas</h2></div>
      <Link className="tx-link" href="/directo">Ver mis invitaciones <Icon name="arrow" size={16} /></Link>
    </div>
    {error ? <><ErrorBox message={error} /><button type="button" className="tx-link" onClick={() => setAttempt(n => n + 1)}>Volver a intentar</button></>
      : !sessions ? <p role="status" className="tx-quiet">Cargando resultados.</p>
      : !sessions.length ? <Empty title="Aún no has completado ninguna partida">Al finalizar un concurso verás aquí tu posición y tus aciertos.</Empty>
      : <ul className="learn-list">{sessions.map(s =>
        <li className="learn-result" key={s.id + "-" + s.finishedAt}>
          <span className="learn-icon"><Icon name="award" size={19} /></span>
          <div><b>{s.title}</b><small>{sessionDate.format(new Date(s.finishedAt))} · Puesto {s.rank} de {s.playerCount} · {s.correctCount}/{s.questionCount} aciertos</small></div>
          <strong>{s.score.toLocaleString("es-ES")} puntos</strong>
        </li>
      )}</ul>}
  </section>;
}
