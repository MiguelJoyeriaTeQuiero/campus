"use client";

import { useEffect, useState } from "react";
import "./device-invitations.css";

const workerPath = "/campus-avisos.js";

async function request(action, method = "GET", body) {
  const response = await fetch("/api/game/push/" + action, {
    method, credentials: "same-origin", cache: "no-store",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.message || "No se pudo actualizar este dispositivo.");
  return result;
}

function supported() {
  return window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function existingRegistration() {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return registration?.active?.scriptURL === new URL(workerPath, window.location.origin).href ? registration : null;
}

export async function getDeviceForLogout() {
  try {
    const registration = await existingRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    return { endpoint: subscription?.endpoint, registration };
  } catch { return {}; }
}

function publicKeyBytes(key) {
  return Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

export function DeviceInvitations({ user }) {
  const [state, setState] = useState("loading");
  const [config, setConfig] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function inspect() {
      let next;
      if (!supported()) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        next = ios && window.isSecureContext && !window.matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
      } else {
        const settings = await request("config");
        if (!active) return;
        setConfig(settings);
        const registration = await existingRegistration();
        const sub = await registration?.pushManager.getSubscription();
        const status = sub && await request("status", "POST", { endpoint: sub.endpoint });
        next = !settings.enabled ? "unconfigured" : Notification.permission === "denied" ? "denied"
          : status?.subscribed && Notification.permission === "granted" ? "on" : "off";
      }
      if (active) setState(next);
    }
    if (user?.role === "employee") inspect().catch(() => { if (active) setState("failed"); });
    return () => { active = false; };
  }, [user?.id, user?.role, attempt]);

  async function activate() {
    setBusy(true);
    setError("");
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        if (permission === "denied") setState("denied");
        else setError("Puedes activar los avisos cuando quieras.");
        return;
      }
      await navigator.serviceWorker.register(workerPath, { scope: "/", updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      let sub = await registration.pushManager.getSubscription();
      const key = publicKeyBytes(config.publicKey);
      if (sub) {
        const oldKey = new Uint8Array(sub.options.applicationServerKey || []);
        if (oldKey.length !== key.length || oldKey.some((v, i) => v !== key[i])) {
          await sub.unsubscribe();
          sub = null;
        }
      }
      sub ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await request("subscription", "POST", { subscription: sub.toJSON() });
      setState("on");
    } catch {
      setError("No se han podido activar los avisos en este dispositivo. Puedes volver a intentarlo.");
    } finally { setBusy(false); }
  }

  async function deactivate() {
    setBusy(true);
    setError("");
    try {
      const registration = await existingRegistration();
      const sub = await registration?.pushManager.getSubscription();
      if (sub) await request("subscription", "DELETE", { endpoint: sub.endpoint });
      registration?.active?.postMessage({ type: "tq-clear-invitations", userId: user.id });
      setState("off");
    } catch { setError("No se han podido desactivar los avisos. Vuelve a intentarlo."); }
    finally { setBusy(false); }
  }

  if (user?.role !== "employee" || state === "loading" || state === "unconfigured") return null;
  const messages = {
    off: "Recibe la invitación también cuando cierres el campus.",
    on: "Este dispositivo recibe invitaciones aunque cierres el campus.",
    denied: "Para recibirlos, permite las notificaciones del campus en los ajustes de tu navegador.",
    install: "Añade el campus a la pantalla de inicio y ábrelo desde allí para activar los avisos.",
    unsupported: "En este navegador recibirás las invitaciones mientras tengas el campus abierto.",
    failed: "No se pudo comprobar la configuración del dispositivo.",
  };
  return <section className="tq-device-notices" aria-label="Avisos del dispositivo">
    <div><h2>Avisos en este dispositivo</h2><p>{messages[state]}</p></div>
    {(state === "off" || state === "on") && <button type="button" disabled={busy} onClick={state === "on" ? deactivate : activate}>
      {busy ? "Actualizando…" : state === "on" ? "Desactivar avisos" : "Activar avisos"}
    </button>}
    {state === "failed" && <button type="button" onClick={() => setAttempt(n => n + 1)}>Reintentar</button>}
    {error && <p className="tq-device-feedback" role="status">{error}</p>}
  </section>;
}
