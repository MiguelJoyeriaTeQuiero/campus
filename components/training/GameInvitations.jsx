"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./ui";
import { DeviceInvitations } from "./DeviceInvitations";
import "./invitations.css";

const Invitations = createContext(null);
const POLL_MS = 4000;
const invitationDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Atlantic/Canary" });
const roomHref = invitation => "/directo/jugar/" + encodeURIComponent(invitation.sessionId);
const entryLabel = invitation => (invitation.joined ? "Volver a " : "Entrar en ") + invitation.title;
const isWaiting = invitation => invitation.canJoin && !invitation.joined;

export function GameInvitationProvider({ user, children }) {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refreshRef = useRef(null);
  const accountId = user?.role === "employee" ? user.id : null;

  useEffect(() => {
    if (!accountId) return;
    let stopped = false, fetching = false, timer;
    const controller = new AbortController();

    async function refresh() {
      clearTimeout(timer);
      if (stopped || fetching || document.visibilityState === "hidden") return;
      fetching = true;
      try {
        const response = await fetch("/api/game/invitations", {
          cache: "no-store", credentials: "same-origin", signal: controller.signal,
        });
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            setInvitations([]);
            throw Error("Tu sesión ha caducado. Vuelve a entrar en el campus.");
          }
          throw Error("No se han podido actualizar las invitaciones.");
        }
        const result = await response.json();
        if (!Array.isArray(result.invitations)) throw Error("No se han podido cargar las invitaciones.");
        if (!stopped) {
          setInvitations(result.invitations);
          setError("");
        }
      } catch (err) {
        if (!stopped) setError(err.message || "No hay conexión con el campus.");
      } finally {
        fetching = false;
        if (!stopped) {
          setLoading(false);
          if (document.visibilityState !== "hidden") timer = setTimeout(refresh, POLL_MS);
        }
      }
    }

    refreshRef.current = refresh;
    const worker = navigator.serviceWorker;
    function onWorkerMessage(event) {
      if (event.data?.type === "tq-invitations-updated") refresh();
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    worker?.addEventListener("message", onWorkerMessage);
    return () => {
      stopped = true;
      refreshRef.current = null;
      clearTimeout(timer);
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      worker?.removeEventListener("message", onWorkerMessage);
    };
  }, [accountId]);

  return <Invitations.Provider value={{ user, accountId, invitations, loading, error, refresh: () => refreshRef.current?.() }}>
    {children}
  </Invitations.Provider>;
}

export const useGameInvitations = () => useContext(Invitations);

function BellIcon({ size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7-2.5 8.5h17C20.5 16 18 15 18 9ZM10 20a2.2 2.2 0 0 0 4 0"/>
  </svg>;
}

function InvitationRow({ invitation }) {
  const available = invitation.canJoin || invitation.joined;
  const wording = invitation.joined ? "Volver a la partida" : available ? "Entrar en la partida" : "Entrada cerrada";
  const status = invitation.phase === "lobby" ? "Sala de espera" : "En curso";
  const created = invitation.createdAt && new Date(invitation.createdAt);
  const content = <>
      <span className="tqi-mark" aria-hidden="true"><Icon name="broadcast" size={19}/></span>
      <span className="tqi-row-copy">
        <strong>{invitation.title}</strong>
        <small>{status}{created && Number.isFinite(created.getTime()) && <> · <time dateTime={created.toISOString()}>{invitationDate.format(created)}</time></>}</small>
        <span className="tqi-row-action">{wording}{available && <Icon name="arrow" size={14}/>}</span>
      </span>
  </>;
  return <li>{available ? <Link href={roomHref(invitation)} className="tqi-row" aria-label={entryLabel(invitation)} prefetch={false}>{content}</Link>
    : <div className="tqi-row tqi-unavailable">{content}</div>}</li>;
}

export function GameInvitationInbox({ compact = false }) {
  const { user, invitations, error, loading, refresh } = useGameInvitations();
  return <div className="tqi-inbox">
    {error && <div className="tqi-error" role="status"><span>{error}</span><button type="button" onClick={refresh}>Reintentar</button></div>}
    {invitations.length > 0 ? <ul className="tqi-list">{invitations.map(invitation => <InvitationRow key={invitation.sessionId} invitation={invitation}/>)}</ul>
      : loading ? <p className="tqi-loading" role="status">Buscando invitaciones…</p>
      : !error && <div className="tqi-empty"><span className="tqi-mark"><BellIcon size={22}/></span>
        <strong>No tienes invitaciones a partidas</strong><p>Cuando Personas abra una sala, podrás entrar desde aquí.</p>
      </div>}
    {!compact && <DeviceInvitations user={user}/>}
  </div>;
}

function readAnnounced(accountId) {
  try {
    const list = JSON.parse(sessionStorage.getItem("tq-game-notices-" + accountId) || "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch { return new Set(); }
}

export function GameInvitationBell() {
  const { accountId, invitations, loading, error, refresh } = useGameInvitations();
  const [open, setOpen] = useState(false);
  const [bannerId, setBannerId] = useState(null);
  const button = useRef(null), dialog = useRef(null), announced = useRef(null);
  const headingId = useId();
  const pending = invitations.filter(isWaiting);
  const count = pending.length;
  const banner = pending.find(invitation => invitation.sessionId === bannerId);

  useEffect(() => {
    if (loading || error) return;
    const seen = announced.current ?? readAnnounced(accountId);
    const waiting = invitations.filter(isWaiting);
    const newInvitation = waiting.find(invitation => !seen.has(invitation.sessionId));
    const ids = waiting.map(invitation => invitation.sessionId);
    if (newInvitation && !open) setBannerId(newInvitation.sessionId);
    if (!announced.current || seen.size !== ids.length || ids.some(id => !seen.has(id))) {
      announced.current = new Set(ids);
      try { sessionStorage.setItem("tq-game-notices-" + accountId, JSON.stringify(ids)); } catch {}
    }
  }, [accountId, invitations, loading, error, open]);

  useEffect(() => {
    if (!open) return;
    const sheet = dialog.current;
    sheet.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; sheet.close(); };
  }, [open]);

  function dismiss() {
    dialog.current?.close();
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }

  return <>
    <button className="tqi-trigger" ref={button} type="button" title="Notificaciones de partidas"
      aria-label={"Notificaciones de partidas, " + (count === 1 ? "1 invitación pendiente" : count + " invitaciones pendientes")}
      aria-haspopup="dialog" aria-expanded={open} onClick={() => { setBannerId(null); setOpen(true); refresh(); }}>
      <BellIcon/>{count > 0 && <span className="tqi-count" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
    </button>
    {open && <dialog ref={dialog} className="tqi-dialog" aria-labelledby={headingId}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="tqi-dialog-inner"><div className="tqi-heading"><h2 id={headingId}>Notificaciones de partidas</h2>
        <button type="button" className="tqi-close" aria-label="Cerrar notificaciones" onClick={dismiss}><Icon name="close" size={18}/></button></div>
        <GameInvitationInbox compact/>
      </div>
    </dialog>}
    {banner && !open && createPortal(<aside className="tqi-banner" aria-label="Invitación a partida">
      <span className="tqi-mark"><BellIcon size={19}/></span>
      <div className="tqi-banner-copy">
        <div role="status"><small>Te han invitado a una partida</small><strong>{banner.title}</strong></div>
        <Link href={roomHref(banner)} prefetch={false} aria-label={entryLabel(banner)}>Entrar en la partida <Icon name="arrow" size={15}/></Link>
      </div>
      <button type="button" className="tqi-close" aria-label="Ocultar aviso" onClick={() => { setBannerId(null); button.current?.focus({ preventScroll: true }); }}><Icon name="close" size={15}/></button>
    </aside>, document.body)}
  </>;
}
