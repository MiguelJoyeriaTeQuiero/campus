"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useContext } from "react";
import { sectionsFor } from "../../../components/training/CampusHeader";
import { CampusNavigation } from "../../../components/training/campus-navigation";
import { Button, Empty, ErrorBox } from "../../../components/training/ui";
import CampusLoading from "./loading";

export default function CampusPage() {
  const {screen,...actions} = useContext(CampusNavigation);
  const route = useParams()?.path || [], section = route[0] || "";
  if (screen?.error) return <section className="tx-panel tx-load-error">
    <ErrorBox message={screen.error}/><Button onClick={() => window.location.reload()}>Volver a cargar</Button>
  </section>;
  if (!screen?.user) return <CampusLoading/>;

  const {data,user,guide,home,View} = screen;
  const admin = user.role === "admin";
  const personalAccount=section==="cuenta" && user.role==="employee" && (route.length===1 || (route.length===2 && route[1]==="apariencia"));
  const allowed = personalAccount || (section==="acogidas" && admin) || (section==="bienvenida" && user.role==="employee") ||
    ["practica","retos","validaciones","ojo-de-joyera","escaparate","ensayo","turno","apoyo","novedades"].includes(section) ||
    sectionsFor(user.role).some(([path]) => path === section);
  if (!allowed || !View) return <Empty title="Página no disponible"><Link className="tx-link" href="/campus">Volver al inicio</Link></Empty>;
  return <div className="tx-view"><View key={screen.pathname} {...{data,user,guide,home,route,admin,...actions}}/></div>;
}
