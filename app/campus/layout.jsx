"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { CampusHeader } from "../../components/training/CampusHeader";
import { GameInvitationProvider } from "../../components/training/GameInvitations";
import { getDeviceForLogout } from "../../components/training/DeviceInvitations";
import { AppearanceProvider, knownStudentCover } from "../../components/training/appearance-context";
import { clearGuideContent } from "../../components/training/guide-content-cache.mjs";
import { CampusNavigation, readSession, startCampusPage, warmStudentPhoto } from "../../components/training/campus-navigation";
import { txHref } from "../../components/training/ui";
import "./[[...path]]/campus.css";
import "../../components/training/appearance-theme.css";

export default function CampusLayout({children}) {
  const router = useRouter(), pathname = usePathname();
  const section = pathname.split("/")[2] || "";
  if (!section && typeof window === "undefined") {
    // The panel independently authenticates the current session on hydration.
    // Its identity must match before the dashboard consumes this early response.
    preload("/campus/actividad/api?view=dashboard",{as:"fetch",crossOrigin:"anonymous"});
  }
  const [screen,setScreen] = useState(null);
  const [toast,setToast] = useState(""), [logging,setLogging] = useState(false);
  const pending = useRef(null), active = useRef(null), expiry = useRef(null);
  const toastTimer = useRef(null), revision = useRef(0);
  const current = screen?.pathname === pathname && !screen.signal?.aborted ? screen : null;
  const user = screen?.user;
  const signal = current?.signal;
  const snapshotEndpoint = current?.snapshotEndpoint;

  const discardPending = useCallback(() => {
    clearTimeout(expiry.current);
    pending.current?.controller.abort();
    pending.current = null;
  }, []);

  const clearSession = useCallback(() => {
    discardPending();
    active.current?.controller.abort();
    clearGuideContent();
    setScreen(null);
  }, [discardPending]);

  const access = useCallback(() => {
    clearSession();
    router.replace("/acceso?next=" + encodeURIComponent(window.location.pathname + window.location.search + window.location.hash));
  }, [clearSession,router]);

  useEffect(() => () => {
    discardPending();
    clearTimeout(toastTimer.current);
  }, [discardPending]);

  useEffect(() => {
    clearTimeout(expiry.current);
    if (pending.current?.pathname !== pathname) discardPending();
    const request = pending.current || startCampusPage(pathname);
    pending.current = null;
    active.current = request;
    request.result.then(result => {
      if (!request.controller.signal.aborted) setScreen(result);
    }).catch(error => {
      if (request.controller.signal.aborted) return;
      if (error.status === 401) { access(); return; }
      setScreen({pathname,error:error.message || "No hay conexión con el campus."});
    });
    return () => { request.controller.abort(); ++revision.current; };
  }, [access,discardPending,pathname]);

  function prepare(destination) {
    if (destination === pathname || !/^\/campus(?:\/|$)/.test(destination)) return;
    discardPending();
    const openingHome=/^\/campus\/?$/.test(destination);
    if (openingHome && user?.role==="employee") warmStudentPhoto(user.id,knownStudentCover(user.id));
    pending.current = startCampusPage(destination);
    // Drop an unclaimed request if the link cancels or the router never commits.
    expiry.current = setTimeout(discardPending,15000);
  }
  function handleClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self") || link.origin !== window.location.origin) return;
    prepare(link.pathname);
  }
  function navigate(path) {
    const href = txHref(path);
    prepare(new URL(href,window.location.origin).pathname);
    router.push(href);
  }
  const notice = useCallback(message => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""),3500);
  }, []);

  const refresh = useCallback(async () => {
    if (!snapshotEndpoint || signal.aborted) return;
    const attempt = ++revision.current;
    try {
      const result = await readSession(snapshotEndpoint,signal);
      if (signal.aborted || attempt !== revision.current) return;
      if (result.user.id !== user.id || result.user.role !== user.role) { window.location.reload(); return; }
      setScreen(previous => ({...previous,data:result.snapshot}));
    } catch (error) {
      if (signal.aborted || attempt !== revision.current) return;
      if (error.status === 401) { access(); return; }
      throw error;
    }
  }, [access,snapshotEndpoint,signal,user]);

  async function mutate(method,path,body) {
    const response = await fetch("/api/training" + path, {
      method, credentials:"same-origin", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) { if (signal && !signal.aborted) access(); throw Error("La sesión ha terminado."); }
    if (!response.ok) throw Error(result.message || result.error || "No se pudo guardar el cambio.");
    try { await refresh(); } catch {
      if (signal && !signal.aborted) setScreen(previous => ({...previous,error:"Cambios guardados. Vuelve a cargar el campus para actualizarlos."}));
    }
    return result;
  }
  async function logout() {
    setLogging(true);
    try {
      const device = user?.role === "employee" ? await getDeviceForLogout() : {};
      const response = await fetch("/api/auth/logout", {
        method:"POST", credentials:"same-origin",
        ...(device.endpoint && {headers:{"Content-Type":"application/json"},body:JSON.stringify({pushEndpoint:device.endpoint})})
      });
      if (!response.ok) throw Error();
      clearSession();
      device.registration?.active?.postMessage({type:"tq-clear-invitations"});
      router.replace("/acceso");
    } catch {
      setLogging(false);
      notice("No se pudo cerrar la sesión. Inténtalo de nuevo.");
    }
  }

  return <CampusNavigation.Provider value={{screen:current,navigate,mutate,notice,refresh,onSessionExpired:access}}>
    <AppearanceProvider user={user} managedHome home={current?.home}><GameInvitationProvider key={user?.id || "anon"} user={user}>
      <div className="tx" onClickCapture={handleClick}>
        <a href="#tx-main" className="tx-skip">Saltar al contenido</a>
        <CampusHeader user={user} section={section} pathname={pathname} onLogout={logout} logging={logging} notice={notice}/>
        <main className="tx-main" id="tx-main" tabIndex={-1}>{children}</main>
        <div className={"tx-toast " + (toast ? "on" : "")} aria-live="polite" role="status">{toast}</div>
      </div>
    </GameInvitationProvider></AppearanceProvider>
  </CampusNavigation.Provider>;
}
