"use client";

import {useEffect,useRef,useState} from "react";
import {progressRequest} from "./course-progress";

const endpoint="/campus/guia/api";
const writes=new Map();

function assertAccount(model,id) {
  if (model.accountId!==id || !Array.isArray(model.read) || !Array.isArray(model.saved) || !Number.isSafeInteger(model.revision)) {
    throw Error("No se pudieron confirmar las marcas de esta cuenta.");
  }
  return model;
}

function newest(current,received) {
  return current?.accountId===received.accountId && current.revision>received.revision?current:received;
}

// A reader can turn the page immediately after marking it. Wait for writes from
// the previous page before reading this account again. The map holds no history.
function sendMark(command) {
  const {accountId}=command;
  const entries=writes.get(accountId) || new Set();
  writes.set(accountId,entries);
  const request=progressRequest(endpoint,{
    method:"PUT",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(command)
  }).then(model=>assertAccount(model,accountId));
  entries.add(request);
  function settled() {
    entries.delete(request);
    if (!entries.size) writes.delete(accountId);
  }
  request.then(settled,settled);
  return request;
}

export function useGuideProgress(accountId) {
  const [model,setModel]=useState(null);
  const [problem,setProblem]=useState(null), [busy,setBusy]=useState(null);
  const session=useRef(null);
  const current=model?.accountId===accountId?model:null;
  const error=problem?.accountId===accountId?problem:null;

  useEffect(()=>{
    if (!accountId) return;
    let activeRead;
    const identity={accountId,saving:false,load};
    session.current=identity;
    setProblem(null);
    setBusy(null);
    function load(clearError=true) {
      activeRead?.abort();
      const request=activeRead=new AbortController();
      async function read() {
        await Promise.allSettled([...(writes.get(accountId) || [])]);
        if (request.signal.aborted) return;
        const reply=await progressRequest(endpoint,{signal:request.signal});
        const received=assertAccount(reply,accountId);
        if (!request.signal.aborted) {
          setModel(previous=>newest(previous,received));
          if (clearError) setProblem(null);
        }
      }
      read().catch(reason=>{
        if (!request.signal.aborted) setProblem({accountId,message:reason.message || "No se pudieron cargar tus marcas."});
      });
    }
    const refresh=()=>{if (document.visibilityState==="visible" && !identity.saving) load(false);};
    load();
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      session.current=null;
      activeRead?.abort();
      document.removeEventListener("visibilitychange",refresh);
    };
  },[accountId]);

  async function save(command) {
    const identity=session.current;
    if (!identity || identity.accountId!==accountId || identity.saving) return false;
    identity.saving=true;
    setBusy(accountId);
    setProblem(null);
    try {
      const received=await sendMark(command);
      if (session.current===identity) setModel(previous=>newest(previous,received));
      return true;
    } catch (reason) {
      if (session.current===identity) {
        const canRetry=!reason.status || reason.status>=500;
        setProblem({accountId,message:reason.message || "No se pudo guardar la marca.",command:canRetry?command:null});
        if (reason.status===409) identity.load(false);
      }
      return false;
    } finally {
      identity.saving=false;
      if (session.current===identity) setBusy(null);
    }
  }

  function mark(field,id,value) {
    if (!current) {
      session.current?.load();
      return Promise.resolve(false);
    }
    return save({accountId,id,field,value,revision:current.revision});
  }
  return {
    read:current?.read || [],saved:current?.saved || [],
    loading:Boolean(accountId && !current && !error),error:error?.message || "",pending:Boolean(accountId && busy===accountId),
    toggleSaved:id=>mark("saved",id,!current?.saved.includes(id)),
    setRead:(id,value)=>mark("read",id,value),
    retry:()=>error?.command?save(error.command):session.current?.load()
  };
}
