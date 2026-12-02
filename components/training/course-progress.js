"use client";

import {useEffect,useState} from "react";
import {newRequestId} from "../request-id";

const endpoint="/campus/aprendizaje/progreso";
const pendingWrites=new Set();

export function videoTime(value) {
  const seconds=Math.floor(value);
  return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}

export function materialAnchor(id) { return "material-"+id; }

export async function progressRequest(path,options={}) {
  const response=await fetch(path,{credentials:"same-origin",cache:"no-store",...options});
  const data=await response.json().catch(()=>null);
  if (!response.ok || !data) {
    const error=Error(data?.message || "No se pudo conectar con el campus.");
    error.status=response.status;
    throw error;
  }
  return data;
}

export function savePlayback(body) {
  const write=progressRequest(endpoint,{
    method:"PUT",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
  }).then(data=>{
    if (!data.item) throw Error("El campus no ha confirmado el punto de reproducción.");
    return data.item;
  });
  pendingWrites.add(write);
  write.then(()=>pendingWrites.delete(write),()=>pendingWrites.delete(write));
  return write;
}

export function useCourseProgress(enabled) {
  const [items,setItems]=useState(null), [error,setError]=useState(""), [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if (!enabled) return;
    let active=true;
    let current;
    async function read() {
      current?.abort();
      const request=current=new AbortController();
      setError("");
      try {
        // A course may have saved on unmount immediately before opening Inicio.
        await Promise.allSettled([...pendingWrites]);
        if (!active || request.signal.aborted) return;
        const data=await progressRequest(endpoint,{signal:request.signal});
        if (!Array.isArray(data.items)) throw Error("No se pudo recuperar el progreso.");
        if (active && !request.signal.aborted) setItems(data.items);
      } catch(err) {
        if (active && !request.signal.aborted) setError(err.message || "No se pudo recuperar el progreso.");
      }
    }
    const refresh=()=>{if (document.visibilityState==="visible") read();};
    read();
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      active=false;current?.abort();
      document.removeEventListener("visibilitychange",refresh);
    };
  },[enabled,attempt]);
  return {items,error,loading:enabled && items===null && !error,retry:()=>setAttempt(n=>n+1)};
}

export function newPlaybackSession() {
  return {sessionId:newRequestId(),startedAt:Date.now(),sequence:0};
}
