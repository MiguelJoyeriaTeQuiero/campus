"use client";

import { useEffect, useRef, useState } from "react";
import { OnboardingDesk } from "./OnboardingDesk";
import { OnboardingSummary } from "./OnboardingSummary";
import { WelcomeDay } from "./WelcomeDay";
import { Button } from "./ui";
import { createProgressWriter, newOnboardingId, onboardingRepository } from "./onboarding-repository.mjs";

export function Onboardings({ repository = onboardingRepository, onSessionExpired }) {
  const [sessions, setSessions] = useState([]);
  const [view, setView] = useState("desk");
  const [current, setCurrent] = useState(null);
  const [busy, setBusy] = useState(true);
  const [problem, setProblem] = useState(null);
  const [listAttempt, setListAttempt] = useState(0);
  const [listFailed, setListFailed] = useState(false);
  const writer = useRef(null);
  const starting = useRef(false), lastCreate = useRef(null);
  const region = useRef(null), previousView = useRef(view), mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const flush = () => { writer.current?.flush().catch(() => {}); };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    const onUnload = event => {
      if (!writer.current?.dirty) return;
      flush();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onUnload);
      flush();
    };
  }, []);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setProblem(null);
    setListFailed(false);
    repository.list().then(rows => { if (active) setSessions(rows); }).catch(error => {
      if (active) { setProblem(error); setListFailed(true); }
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [repository, listAttempt]);

  useEffect(() => {
    if (problem?.status === 401) onSessionExpired?.();
  }, [problem, onSessionExpired]);

  useEffect(() => {
    if (view === previousView.current) return;
    previousView.current = view;
    region.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view]);

  function remember(session) {
    setSessions(rows => [session, ...rows.filter(row => row.id !== session.id)]);
  }

  function select(session, nextView) {
    const selected = createProgressWriter(repository, session, snapshot => {
      if (!mounted.current || writer.current !== selected) return;
      setCurrent(snapshot);
      remember(snapshot);
      if (!selected.dirty) setProblem(null);
    }, error => { if (mounted.current && writer.current === selected) setProblem(error); });
    writer.current = selected;
    setCurrent(session);
    setProblem(null);
    setView(nextView);
  }

  async function start(input) {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const card = { ...input.card, title: input.card.title.trim(), message: input.card.message.trim() };
      if (!input.name || !input.position || !card.title || !card.message) {
        throw Error("Completa el nombre, el puesto, el título de la carta y su dedicatoria.");
      }
      const entry = { ...input, card };
      const signature = JSON.stringify(entry);
      if (signature !== lastCreate.current?.signature) lastCreate.current = { signature, id: newOnboardingId() };
      const session = await repository.create({ ...entry, id: lastCreate.current.id });
      if (!mounted.current) return;
      lastCreate.current = null;
      remember(session);
      select(session, "day");
    } catch (error) {
      if (mounted.current) setProblem(error);
    } finally {
      starting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function leave(to) {
    const active = writer.current;
    if (to === "summary") setView("summary");
    try {
      await active.flush();
      if (!mounted.current || writer.current !== active) return;
      setProblem(null);
      if (to !== "summary") { writer.current = null; setCurrent(null); setView("desk"); }
    } catch (error) { if (mounted.current) setProblem(error); }
  }

  async function recover() {
    const active = writer.current;
    try {
      if (problem?.status !== 409) { await active.flush(); setProblem(null); return; }
      const updated = (await repository.list()).find(item => item.id === active.current.id);
      if (!mounted.current || writer.current !== active) return;
      if (!updated) throw Error("No se ha encontrado la acogida guardada.");
      remember(updated);
      select(updated, updated.status === "completed" ? "summary" : view);
    } catch (error) { if (mounted.current) setProblem(error); }
  }

  return <div ref={region} tabIndex={-1} aria-label="Acogidas del Departamento de Personas">
    {view === "desk" && <>
      {listFailed && <div className="oh-alert" role="alert">
        <p>{problem?.message}</p><Button variant="light" onClick={() => setListAttempt(n => n + 1)}>Volver a cargar</Button>
      </div>}
      <OnboardingDesk sessions={sessions} onStart={start} onResume={item => select(item, "day")}
        onReview={item => select(item, "summary")} error={!listFailed ? problem?.message : ""} busy={busy || listFailed} local={Boolean(repository.local)}/>
    </>}
    {view !== "desk" && problem && <div className="oh-alert" role="alert">
      <p>{problem.message}</p>
      <button type="button" className="tx-link" onClick={recover}>
        {problem.status === 409 ? "Descartar mis cambios pendientes y cargar la versión guardada" : "Reintentar el guardado"}
      </button>
    </div>}
    {view === "day" && current && <WelcomeDay key={current.id} session={current}
      onProgress={(progress, status) => writer.current.update(progress, status)} onExit={leave}/>}
    {view === "summary" && current && <OnboardingSummary key={current.id} session={current}
      onBack={() => leave("desk")} onResume={() => setView("day")}
      onReveal={() => writer.current.update({ ...writer.current.current.progress, revealed: true }, "completed")}/>}
  </div>;
}
