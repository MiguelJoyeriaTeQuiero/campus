import { createContext } from "react";
import { readGuideSession } from "./guide-content-cache.mjs";
import { startHomeRead } from "./home-read.mjs";

export const CampusNavigation = createContext(null);

const views = {
  "": {snapshot: true, load: () => import("./Home").then(module => module.Dashboard)},
  "catalogo": {snapshot: true, load: () => import("./Catalog").then(module => module.Catalog)},
  "convocatorias": {snapshot: true, load: () => import("./Editions").then(module => module.Editions)},
  "camino": {snapshot: true, load: () => import("./Catalog").then(module => module.Pathways)},
  "personas": {snapshot: true, load: () => import("./People").then(module => module.People)},
  "solicitudes": {snapshot: true, load: () => import("./People").then(module => module.Requests)},
  "practica": {snapshot: true, load: () => import("./Practice").then(module => module.Practice)},
  "expediente": {snapshot: true, load: () => import("./MyRecord").then(module => module.MyRecord)},
  "mostrador": {snapshot: true, load: () => import("./CounterDesk").then(module => module.CounterDesk)},
  "retos": {snapshot: true, load: () => import("./WeeklyChallenges").then(module => module.WeeklyChallenges)},
  "cuenta": {snapshot: true, load: () => import("./AppearanceEditor").then(module => module.AppearanceEditor)},
  "bienvenida": {snapshot: true, load: () => import("./StudentActivities").then(module => module.FirstWeek)},
  "validaciones": {load: () => import("./StoreValidation").then(module => module.StoreValidation)},
  "ojo-de-joyera": {load: () => import("./JewelerEye").then(module => module.JewelerEye)},
  "escaparate": {load: () => import("./Showcase").then(module => module.Showcase)},
  "ensayo": {load: () => import("./TeamRehearsal").then(module => module.TeamRehearsal)},
  "turno": {load: () => import("./RoleShift").then(module => module.RoleShift)},
  "apoyo": {load: () => import("./TeamInsights").then(module => module.TeamInsights)},
  "novedades": {load: () => import("./CourseUpdates").then(module => module.CourseUpdates)},
  "guia": {load: () => import("./Guide").then(module => module.Guide)},
};

export async function readSession(snapshotEndpoint, signal) {
  const response = await fetch(snapshotEndpoint || "/api/auth/me", {
    credentials: "same-origin", cache: "no-store", signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(Error(result?.message || "No se pudo cargar el campus."), {status: response.status});
  if (!result || (snapshotEndpoint && !result.snapshot)) throw Error("No se pudo cargar el campus.");
  if (!result.user) throw Object.assign(Error("Inicia sesión para acceder."), {status: 401});
  return result;
}

export function startCampusPage(pathname) {
  const section = pathname.split("/")[2] || "";
  const view = Object.hasOwn(views,section) ? views[section] : null;
  const controller = new AbortController();
  const {signal} = controller;
  const snapshotEndpoint = section === "" ? "/api/training/home" : view?.snapshot ? "/api/training/bootstrap" : null;
  const session = section === "guia" ? readGuideSession(signal) : readSession(snapshotEndpoint,signal);
  const home = section === "" ? startHomeRead(signal) : null;
  const result = Promise.all([session,view?.load()]).then(([model,View]) => ({
    pathname, user:model.user, data:model.snapshot, guide:model.guide, home, View, signal, snapshotEndpoint
  }));
  // A click can be canceled by the link handler before Next mounts the page.
  result.catch(() => {});
  return {pathname,controller,result};
}
