"use client";

import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from "react";
import {usePathname} from "next/navigation";
import {appearanceAttributes,defaultPreferences} from "./appearance-options";

const endpoint="/campus/cuenta/apariencia/api";
const channelName="tq-campus-apariencia";
const defaults=defaultPreferences();
const Appearance=createContext({preferences:defaults,customCover:null,profileImage:null,procedures:[],loading:false});
const query="(prefers-color-scheme: dark)";
const detail={game:0,header:1,home:2,editor:3};

function watchSystemTheme(notify) {
  const media=window.matchMedia(query);
  media.addEventListener("change",notify);
  return ()=>media.removeEventListener("change",notify);
}
export function useSystemDark() {
  return useSyncExternalStore(watchSystemTheme,()=>window.matchMedia(query).matches,()=>false);
}
export const useAppearance=()=>useContext(Appearance);

// Keep only visual settings for the last verified account during campus navigation.
let lastLook=null;
export function knownStudentCover(accountId) {
  return accountId && lastLook?.accountId===accountId ? lastLook.cover : null;
}
function visualSettings({theme,accent,textSize,spacing,reduceMotion}) {
  return {theme,accent,textSize,spacing,reduceMotion};
}

async function requestAppearance(url,options={}) {
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options});
  const result=await response.json().catch(()=>null);
  if (!response.ok || !result?.preferences || !Number.isSafeInteger(result.version)) {
    throw Object.assign(Error(result?.message || "No se pudo recuperar el aspecto de tu cuenta."),{status:response.status});
  }
  return result;
}

function AppearanceSession({accountId,view,managedHome,home,children}) {
  const [model,setModel]=useState(null), [error,setError]=useState("");
  const [profileImage,setProfileImage]=useState(null);
  const [initialLook,setInitialLook]=useState(()=>lastLook?.accountId===accountId ? {...defaults,...lastLook.settings} : defaults);
  const current=useRef(null), reading=useRef(null), active=useRef(false), channel=useRef(null);
  const systemDark=useSystemDark();
  const preferences=model?.preferences ?? initialLook;
  const requestedView=model && detail[model.view]>detail[view] ? model.view : view;

  const accept=useCallback((result,loadedView)=>{
    if (result.accountId!==accountId) {
      throw Object.assign(Error("La cuenta ha cambiado. Vuelve a entrar en tu espacio."),{status:403,changedAccount:true});
    }
    if (!active.current) return result;
    const previous=current.current;
    if (previous && result.version<previous.version) return previous;
    if (previous?.version===result.version && detail[previous.view]>detail[loadedView]) return previous;
    const next={...previous,...result,view:loadedView,preferences:{...defaults,...result.preferences}};
    current.current=next;
    lastLook={accountId,settings:visualSettings(next.preferences),cover:result.preferences.cover ?? knownStudentCover(accountId)};
    setModel(next);setError("");
    return next;
  },[accountId]);

  const checkSession=useCallback(async reason=>{
    if (![401,403].includes(reason.status) || !active.current) return;
    current.current=null;lastLook=null;setModel(null);setInitialLook(defaults);setProfileImage(null);
    if (reason.changedAccount || reason.status===401) {
      window.location.reload();
      return;
    }
    // A shared device can change from an employee to Personas in another tab.
    const response=await fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store"});
    if (!active.current || !response.ok) return;
    const {user}=await response.json();
    if (active.current && (user?.id!==accountId || user?.role!=="employee")) window.location.reload();
  },[accountId]);

  const reload=useCallback(async()=>{
    if (!accountId) return;
    reading.current?.abort();
    const controller=new AbortController();
    reading.current=controller;
    const known=current.current;
    const params=new URLSearchParams();
    if (requestedView==="game") params.set("display","1");
    else if (requestedView!=="editor") params.set("view",requestedView);
    if (known?.view===requestedView && detail[requestedView]>=detail.home) params.set("knownCover",known.version);
    try {
      const result=await requestAppearance(endpoint+(params.size?"?"+params:""),{signal:controller.signal});
      if (!controller.signal.aborted) return accept(result,requestedView);
    } catch (reason) {
      if (controller.signal.aborted || !active.current) return;
      checkSession(reason).catch(()=>{});
      setError(reason.message);
      throw reason;
    }
  },[accountId,requestedView,accept,checkSession]);

  useEffect(()=>{
    active.current=true;
    if (!accountId) {lastLook=null;return ()=>{active.current=false;};}
    let disposed=false;
    const refresh=()=>{reload().catch(()=>{});};
    const onVisible=()=>{if (document.visibilityState==="visible") refresh();};
    if (view==="home" && managedHome) {
      // The route verifies the signed-in user independently of the early activity read.
      home?.result.then(model=>{
        if (disposed) return;
        const next=model.appearance;
        if (model.role==="employee" && model.accountId===accountId && next?.accountId===accountId) {
          if (!next.partial) {accept(next,"home");return;}
          if (current.current?.version===next.version && current.current.customCover) return;
        }
        refresh();
      }).catch(()=>{if (!disposed) refresh();});
    } else if (!current.current || detail[current.current.view]<detail[requestedView]) refresh();
    document.addEventListener("visibilitychange",onVisible);
    let updates;
    if (typeof BroadcastChannel!=="undefined") {
      updates=new BroadcastChannel(channelName);
      updates.onmessage=event=>{if (event.data===accountId) refresh();};
      channel.current=updates;
    }
    return ()=>{
      disposed=true;active.current=false;reading.current?.abort();updates?.close();channel.current=null;
      document.removeEventListener("visibilitychange",onVisible);
    };
  },[accountId,reload,requestedView,view,managedHome,home,accept]);

  useLayoutEffect(()=>{
    if (!accountId) return;
    const root=document.documentElement;
    const attrs=appearanceAttributes(preferences,systemDark);
    for (const [name,value] of Object.entries(attrs)) root.setAttribute(name,value);
    return ()=>{for (const name of Object.keys(attrs)) root.removeAttribute(name);};
  },[accountId,preferences,systemDark]);

  async function write(payload,expectedVersion) {
    if (view!=="editor" || current.current?.view!=="editor") throw Error("Recarga el aspecto de tu cuenta antes de guardar.");
    try {
      const result=await requestAppearance(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...payload,accountId,expectedVersion:expectedVersion ?? current.current.version})});
      const next=accept(result,"editor");
      channel.current?.postMessage(accountId);
      return next;
    } catch (reason) {
      if (reason.status===409) reload().catch(()=>{});
      checkSession(reason).catch(()=>{});
      throw reason;
    }
  }
  const coverReady=Boolean(error || (model && model.view!=="game" && (preferences.cover!=="custom" || model.customCover)));
  const value={preferences,coverReady,customCover:model?.customCover ?? null,procedures:model?.procedures ?? [],
    version:model?.version ?? null,loading:Boolean(accountId && (!model || detail[model.view]<detail[view]) && !error),error,reload,profileImage,setProfileImage,
    save:(next,customCover,version)=>write({preferences:next,customCover},version),reset:version=>write({reset:true},version)};
  return <Appearance.Provider value={value}>{children}</Appearance.Provider>;
}

export function AppearanceProvider({user,displayOnly=false,managedHome=false,home,children}) {
  const accountId=user?.role==="employee" ? user.id : null;
  const section=usePathname()?.split("/")[2] ?? "";
  const view=displayOnly ? "game" : section==="cuenta" ? "editor" : !section || section==="expediente" ? "home" : "header";
  return <AppearanceSession key={user ? user.role+":"+user.id : "signed-out"} accountId={accountId} view={view}
    managedHome={managedHome && !section} home={home}>{children}</AppearanceSession>;
}
