"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, txHref } from "./ui";
import { GameInvitationBell } from "./GameInvitations";
import { Picture, ProfilePictureEditor } from "./ProfilePicture";
import { useAppearance } from "./appearance-context";
import { AwardMedal } from "./AwardMedal";

const profileImagePath = "/campus/cuenta/imagen";
const appearancePath = "/campus/cuenta/apariencia";

const sections = {
  admin: [
    ["", "Inicio", "inicio"],
    ["catalogo", "Catálogo", "catalogo"],
    ["mostrador", "Mostrador", "store"],
    ["convocatorias", "Convocatorias", "convocatorias"],
    ["camino", "Itinerarios", "camino"],
    ["personas", "Personas", "personas"],
    ["solicitudes", "Solicitudes", "solicitudes"],
  ],
  employee: [
    ["", "Inicio", "inicio"],
    ["camino", "Mi camino", "camino"],
    ["mostrador", "Mostrador", "store"],
    ["catalogo", "Catálogo", "catalogo"],
    ["convocatorias", "Calendario", "convocatorias"],
    ["expediente", "Mi expediente", "award"],
  ],
};

export const sectionsFor = role => sections[role === "admin" ? "admin" : "employee"];

function NavItems({ items, current, onNavigate }) {
  return items.map(([path, label, icon]) =>
    <Link key={path} href={txHref(path)} aria-current={path === current ? "page" : undefined} onClick={onNavigate}>
      <Icon name={icon} size={18}/><span>{label}</span>
    </Link>
  );
}

export function CampusHeader({ user, section, pathname, onLogout, logging, notice }) {
  const [accountOpen, setAccountOpen] = useState(false);
  const {profileImage:image,setProfileImage:setImage,preferences}=useAppearance();
  const [editing, setEditing] = useState(false);
  const imageRevision = useRef(0);
  const [navOpen, setNavOpen] = useState(false);
  const account = useRef(null);
  const accountButton = useRef(null);
  const navButton = useRef(null);
  const drawer = useRef(null);
  const items = sectionsFor(user?.role);
  const current = section === "practica" ? "catalogo" : section;
  const employee = user?.role === "employee";
  const initials = (user?.name || user?.email || "").trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();

  useEffect(() => {
    if (!user) return;
    const controller=new AbortController(), revision=++imageRevision.current;
    fetch(profileImagePath,{signal:controller.signal,cache:"no-store"})
      .then(async res=>{if (!res.ok) throw Error(); return res.json();})
      .then(result=>{if (revision===imageRevision.current) setImage(result.image);})
      .catch(()=>{});
    return ()=>controller.abort();
  },[user,setImage]);

  function editImage() {
    setAccountOpen(false);
    if (navOpen) dismissNavigation();
    setEditing(true);
  }
  async function saveImage(value) {
    const res=await fetch(profileImagePath,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:value})});
    const result=await res.json().catch(()=>({}));
    if (!res.ok) throw Error(result.message || "No se pudo guardar la imagen.");
    if (!Object.hasOwn(result,"image")) throw Error("El campus no ha confirmado el guardado. Vuelve a intentarlo.");
    ++imageRevision.current;
    setImage(result.image);
    setEditing(false);
    notice("Imagen de perfil guardada");
  }

  function dismissNavigation() {
    drawer.current?.close();
    setNavOpen(false);
    navButton.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    setAccountOpen(false);
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    function outside(event) {
      if (!account.current?.contains(event.target)) setAccountOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountButton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!navOpen) return;
    const dialog = drawer.current;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1080px)");
    function closeOnDesktop() { if (desktop.matches) setNavOpen(false); }
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previous;
      dialog.close();
    };
  }, [navOpen]);

  return <header className="tx-header">
    <div className="tx-navwrap">
      <Link href="/campus" aria-label="Te Quiero, inicio del campus" className="tx-brand">
        <img src="/marca/logo.svg" width="174" height="34" alt="Te Quiero"/>
      </Link>
      {user && <>
        <nav className="tx-nav" aria-label="Campus"><NavItems items={items} current={current}/></nav>
        <div className={"tx-header-tools" + (employee ? " has-invitations" : "")}>
          {employee ? <GameInvitationBell/> : <Link className="tx-game-link" href="/directo"><Icon name="broadcast" size={16}/> TQ en directo</Link>}
          <button className="tx-menu-trigger" ref={navButton} type="button" aria-label="Abrir menú de navegación" aria-expanded={navOpen} aria-haspopup="dialog"
            onClick={() => { setAccountOpen(false); setNavOpen(true); }}>
            <Icon name="menu" size={20}/><span>Menú</span>
          </button>
          <div className="tx-user" ref={account}>
            <button className="tx-account-trigger" ref={accountButton} type="button" aria-expanded={accountOpen} aria-label="Menú de cuenta"
              title="Mi cuenta" onClick={() => setAccountOpen(open => !open)}><span className="tx-account-avatar"><Picture image={image} initials={initials}/></span>
              {employee && preferences.favoriteBadge && <span className="tx-avatar-award" title={preferences.favoriteBadge}><AwardMedal title={preferences.favoriteBadge}/></span>}</button>
            {accountOpen && <div className="tx-user-pop">
              <strong>{user.name}</strong><small>{user.email}</small>
              {employee && <Link className="tx-account-appearance" href={appearancePath} onClick={()=>setAccountOpen(false)}><Icon name="appearance" size={17}/>Mi cuenta · Apariencia</Link>}
              <button type="button" onClick={editImage}><Icon name="edit" size={17}/>Cambiar imagen de perfil</button>
              <button type="button" onClick={onLogout} disabled={logging}><Icon name="logout" size={17}/>{logging ? "Cerrando sesión…" : "Cerrar sesión"}</button>
            </div>}
          </div>
        </div>
        {navOpen && <dialog ref={drawer} className="tx-nav-sheet" aria-label="Navegación del campus"
          onCancel={event => { event.preventDefault(); dismissNavigation(); }}
          onClick={event => { if (event.target === event.currentTarget) dismissNavigation(); }}>
          <div className="tx-sheet-body">
            <div className="tx-sheet-heading"><strong>Menú del campus</strong><button type="button" className="tx-icon-button" aria-label="Cerrar menú" onClick={dismissNavigation}><Icon name="close"/></button></div>
            <nav className="tx-sheet-nav" aria-label="Campus"><NavItems items={items} current={current} onNavigate={() => setNavOpen(false)}/></nav>
            <Link className="tx-sheet-game" href="/directo" onClick={() => setNavOpen(false)}><Icon name="broadcast"/>{employee ? "Mis invitaciones a partidas" : "TQ en directo"}<Icon name="arrow" size={16}/></Link>
            {employee && <Link className="tx-account-appearance tx-sheet-appearance" href={appearancePath} onClick={dismissNavigation}><Icon name="appearance" size={17}/>Mi cuenta · Apariencia</Link>}
            <div className="tx-sheet-account">
              <small>{user.email}</small>
              <button type="button" onClick={editImage}><span className="profile-sheet-picture" aria-hidden="true"><Picture image={image} initials={initials}/></span>Cambiar imagen de perfil</button>
              <button type="button" onClick={onLogout} disabled={logging}><Icon name="logout" size={16}/>Cerrar sesión</button>
            </div>
          </div>
        </dialog>}
        {editing && <ProfilePictureEditor initial={image} initials={initials} onSave={saveImage} onClose={()=>setEditing(false)}/>}
      </>}
    </div>
  </header>;
}
