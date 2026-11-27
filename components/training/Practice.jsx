"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Empty, ErrorBox, Icon, Intro, Status, txHref, useAction } from "./ui";
import "./learning.css";

export function Practice({ route, data }) {
  const id = route[1];
  const course = data.courses.find(c => c.id === id);
  const [modules, setModules] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const heading = useRef(null);
  const action = useAction();
  const endpoint = "/api/training/practice/" + encodeURIComponent(id);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw Error(result.error || result.message || "No se puede abrir el cuaderno.");
        setModules(result.modules);
        setIndex(Math.max(0, result.modules.findIndex(item => !item.completed)));
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, [endpoint, attempt]);

  function select(i) {
    setIndex(i);
    setAnswer(null);
    setFeedback(null);
    requestAnimationFrame(() => heading.current?.focus());
  }

  const lesson = modules?.[index];
  const completed = modules?.filter(item => item.completed).length ?? 0;
  async function submit(event) {
    event.preventDefault();
    if (!lesson || answer == null) return;
    await action.run(async () => {
      const response = await fetch(endpoint + "/" + encodeURIComponent(lesson.id), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ optionIndex: answer })
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || result.message || "No se pudo registrar la práctica.");
      setModules(result.modules);
      setFeedback({ correct: result.correct, text: result.feedback });
    });
  }

  return <div className="learn-workbook">
    <Link className="tx-back" href={txHref("catalogo/" + id)}><Icon name="back" /> Ficha de formación</Link>
    <Intro eyebrow="Cuaderno de práctica" title={course?.title || "Prácticas del curso"} description="Repasa los casos a tu ritmo. Tu progreso se guarda al resolver cada práctica." />
    {error ? <div className="tx-panel"><ErrorBox message={error} /><Button variant="light" onClick={() => setAttempt(n => n + 1)}>Volver a intentar</Button></div>
      : !modules ? <div className="tx-loading" role="status"><span />Cargando prácticas.</div>
      : !lesson ? <Empty title="No hay prácticas disponibles" />
      : <div className="learn-book-grid">
        <aside className="tx-panel learn-index" aria-label="Índice del cuaderno">
          <h2>Prácticas</h2>
          <div className="learn-progress">
            <span>{completed} de {modules.length} completadas</span>
            <progress max={modules.length} value={completed} aria-label="Prácticas completadas" />
          </div>
          <ol className="learn-lessons">{modules.map((item, i) => <li key={item.id}>
            <button className="learn-step" type="button" aria-current={i === index ? "step" : undefined} onClick={() => select(i)} disabled={action.busy}>
              <span className={item.completed ? "learn-step-index done" : "learn-step-index"}>{item.completed ? <Icon name="check" size={15} /> : i + 1}</span>
              <span>{item.title}{item.completed && <span className="learn-sr"> (completada)</span>}</span>
            </button>
          </li>)}</ol>
          <label className="learn-jump">Ir a la práctica
            <select value={index} onChange={e => select(Number(e.target.value))} disabled={action.busy}>
              {modules.map((m, i) => <option key={m.id} value={i}>{i + 1}. {m.title}{m.completed ? " (completada)" : ""}</option>)}
            </select>
          </label>
        </aside>
        <article className="tx-panel learn-article">
          <div className="learn-article-meta"><span>Práctica {index + 1} de {modules.length}</span>{lesson.completed && <Status value="accredited">Completada</Status>}</div>
          <h2 ref={heading} tabIndex={-1}>{lesson.title}</h2>
          <p className="learn-lead">{lesson.lead}</p>
          {lesson.sections.map(([title, body]) => <section className="learn-body-section" key={title}><h3>{title}</h3><p>{body}</p></section>)}
          <form onSubmit={submit} className="learn-exercise">
            <fieldset className="learn-question" disabled={action.busy}>
              <legend>{lesson.question}</legend>
              {lesson.options.map((text, i) => <label className={answer === i ? "is-selected" : ""} key={i}>
                <input type="radio" name="practice-answer" checked={answer === i} onChange={() => { setAnswer(i); setFeedback(null); }} />
                <span>{text}</span>
              </label>)}
            </fieldset>
            {feedback && <div role="status" className={"learn-feedback " + (feedback.correct ? "correct" : "")}>
              <Icon name={feedback.correct ? "check" : "info"} /><div><b>{feedback.correct ? "Respuesta correcta" : "Revisa la respuesta"}</b><p>{feedback.text}</p></div>
            </div>}
            <ErrorBox message={action.error} />
            <div className="tx-actions">
              <Button type="submit" disabled={action.busy || answer == null}>{action.busy ? "Comprobando…" : "Comprobar respuesta"}</Button>
              {lesson.completed && (index < modules.length - 1 ? <Button variant="light" disabled={action.busy} onClick={() => select(index + 1)}>Siguiente práctica <Icon name="arrow" size={16} /></Button> : <Link className="tx-button light" href={txHref("catalogo/" + id)}>Volver a la ficha</Link>)}
            </div>
          </form>
        </article>
      </div>}
  </div>;
}
