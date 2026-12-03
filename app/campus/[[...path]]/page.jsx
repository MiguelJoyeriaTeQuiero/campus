"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CampusHeader, sectionsFor } from "../../../components/training/CampusHeader";
import { GameInvitationProvider } from "../../../components/training/GameInvitations";
import { getDeviceForLogout } from "../../../components/training/DeviceInvitations";
import { Catalog, Pathways } from "../../../components/training/Catalog";
import { Editions } from "../../../components/training/Editions";
import { Dashboard, MyRecord } from "../../../components/training/Home";
import { People, Requests } from "../../../components/training/People";
import { Practice } from "../../../components/training/Practice";
import { CounterDesk } from "../../../components/training/CounterDesk";
import { WeeklyChallenges } from "../../../components/training/WeeklyChallenges";
import { JewelerEye } from "../../../components/training/JewelerEye";
import { Showcase } from "../../../components/training/Showcase";
import { TeamRehearsal } from "../../../components/training/TeamRehearsal";
import { RoleShift } from "../../../components/training/RoleShift";
import { TeamInsights } from "../../../components/training/TeamInsights";
import { CourseUpdates } from "../../../components/training/CourseUpdates";
import { FirstWeek } from "../../../components/training/StudentActivities";
import { Guide } from "../../../components/training/Guide";
import { StoreValidation } from "../../../components/training/StoreValidation";
import { AppearanceProvider } from "../../../components/training/appearance-context";
import { AppearanceEditor } from "../../../components/training/AppearanceEditor";
import { Empty, Button, ErrorBox, txHref } from "../../../components/training/ui";
import "./campus.css";
import "../../../components/training/appearance-theme.css";

const views = {
  "": Dashboard, catalogo: Catalog, convocatorias: Editions, camino: Pathways,
  personas: People, solicitudes: Requests, practica: Practice, expediente: MyRecord, mostrador: CounterDesk, retos: WeeklyChallenges,
  validaciones: StoreValidation, cuenta: AppearanceEditor,
  "ojo-de-joyera": JewelerEye, escaparate: Showcase,
  ensayo: TeamRehearsal, turno: RoleShift, apoyo: TeamInsights, novedades: CourseUpdates, bienvenida: FirstWeek,
  guia: Guide,
};

export default function Campus() {
  const router = useRouter(), pathname = usePathname();
  const route = useParams()?.path || [], section = route[0] || "";
  const [user, setUser] = useState(null), [data, setData] = useState(null);
  const [error, setError] = useState(""), [toast, setToast] = useState(""), [logging, setLogging] = useState(false);
  const toastTimer = useRef(null), revision = useRef(0);
  const notice = useCallback(message => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }, []);
  const access = useCallback(() => {
    router.replace("/acceso?next=" + encodeURIComponent(window.location.pathname + window.location.search));
  }, [router]);

  const load = useCallback(async () => {
    const attempt = ++revision.current;
    const response = await fetch("/api/training/snapshot", { credentials: "same-origin", cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) { access(); return; }
    if (!response.ok) throw Error(result.message || result.error || "No se pudo cargar el campus.");
    if (attempt === revision.current) { setData(result); setError(""); }
  }, [access]);
  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" });
        const result = await response.json();
        if (!active) return;
        if (!response.ok) throw Error("No se pudo conectar con el campus.");
        if (!result.user) { access(); return; }
        setUser(result.user);
        await load();
      } catch (e) {
        if (active) setError(e.message || "No hay conexión con el campus.");
      }
    }
    initialize();
    return () => { active = false; ++revision.current; clearTimeout(toastTimer.current); };
  }, [access, load]);

  async function mutate(method, path, body) {
    const response = await fetch("/api/training" + path, {
      method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) { access(); throw Error("La sesión ha terminado."); }
    if (!response.ok) throw Error(result.message || result.error || "No se pudo guardar el cambio.");
    try { await load(); } catch { setError("Cambios guardados. Vuelve a cargar el campus para actualizarlos."); }
    return result;
  }
  async function logout() {
    setLogging(true);
    try {
      const device = user?.role === "employee" ? await getDeviceForLogout() : {};
      const response = await fetch("/api/auth/logout", {
        method: "POST", credentials: "same-origin",
        ...(device.endpoint && { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pushEndpoint: device.endpoint }) }),
      });
      if (!response.ok) throw Error();
      device.registration?.active?.postMessage({ type: "tq-clear-invitations" });
      router.replace("/acceso");
    } catch {
      setLogging(false);
      notice("No se pudo cerrar la sesión. Inténtalo de nuevo.");
    }
  }

  const admin = user?.role === "admin";
  const personalAccount=section==="cuenta" && user?.role==="employee" && (route.length===1 || (route.length===2 && route[1]==="apariencia"));
  const allowed = personalAccount || (section==="bienvenida" && user?.role==="employee") ||
    ["practica","retos","validaciones","ojo-de-joyera","escaparate","ensayo","turno","apoyo","novedades"].includes(section) ||
    sectionsFor(user?.role).some(([path]) => path === section);
  const View = allowed ? views[section] : null;
  const props = { data, admin, user, route, navigate: path => router.push(txHref(path)), mutate, notice, refresh:load };

  return <AppearanceProvider user={user}><GameInvitationProvider key={user?.id || "anon"} user={user}><div className="tx">
    <a href="#tx-main" className="tx-skip">Saltar al contenido</a>
    <CampusHeader user={user} section={section} pathname={pathname} onLogout={logout} logging={logging} notice={notice}/>
    <main className="tx-main" id="tx-main" tabIndex={-1}>
      {error ? <section className="tx-panel tx-load-error"><ErrorBox message={error}/><Button onClick={() => window.location.reload()}>Volver a cargar</Button></section>
        : !user || !data ? <div className="tx-loading" role="status"><span aria-hidden="true"/>Cargando tu espacio de formación…</div>
        : View ? <div key={section==="guia"?"guia:"+user.id:pathname} className="tx-view"><View {...props}/></div>
        : <Empty title="Página no disponible"><Link className="tx-link" href="/campus">Volver al inicio</Link></Empty>}
    </main>
    <div className={"tx-toast " + (toast ? "on" : "")} aria-live="polite" role="status">{toast}</div>
  </div></GameInvitationProvider></AppearanceProvider>;
}
