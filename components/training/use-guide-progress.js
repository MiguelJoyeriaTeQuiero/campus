"use client";

import {useEffect,useRef,useState} from "react";
import {progressRequest} from "./course-progress";
import {assertGuideProgress} from "./guide-content-cache.mjs";
import {trackGuideWrite,waitForGuideWrites} from "./guide-pending-writes.mjs";

const endpoint="/campus/guia/api";
function newest(current,received) {
  if (!received) return current;
  return current?.accountId===received.accountId && current.role===received.role && current.revision>received.revision?current:received;
}

// A reader can turn the page immediately after marking it. Wait for writes from
// the previous page before reading this account again. The map holds no history.
function sendMark(command) {
  const request=progressRequest(endpoint,{
    method:"PUT",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(command)
  }).then(model=>assertGuideProgress(model,command.accountId,command.role));
  return trackGuideWrite(request);
}

export function useGuideProgress(accountId,role,initial,initialError) {
  const [model,setModel]=useState(null);
  const [problem,setProblem]=useState(null), [busy,setBusy]=useState(null);
  const session=useRef(null);
  const updated=model?.accountId===accountId && model.role===role?model:null;
  const current=newest(updated,initial?.accountId===accountId && initial.role===role?initial:null);
  const error=problem?.accountId===accountId && problem.role===role?problem:(!current && initialError?{message:initialError}:null);

  useEffect(()=>{
    if (!accountId) return;
    let activeRead;
    const identity={accountId,role,saving:false,load};
    session.current=identity;
    setProblem(null);
    setBusy(null);
    function load(clearError=true) {
      activeRead?.abort();
      const request=activeRead=new AbortController();
      async function read() {
        await waitForGuideWrites();
        if (request.signal.aborted) return;
        const reply=await progressRequest(endpoint,{signal:request.signal});
        const received=assertGuideProgress(reply,accountId,role);
        if (!request.signal.aborted) {
          setModel(previous=>newest(previous,received));
          setProblem(previous=>{
            if ([401,403].includes(previous?.status)) return previous;
            if (clearError) return null;
            return previous?.command || previous?.status===409?previous:null;
          });
        }
      }
      read().catch(reason=>{
        if (!request.signal.aborted) setProblem({accountId,role,status:reason.status,message:reason.message || "No se pudieron cargar tus marcas."});
      });
    }
    const refresh=()=>{if (document.visibilityState==="visible" && !identity.saving) load(false);};
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      session.current=null;
      activeRead?.abort();
      document.removeEventListener("visibilitychange",refresh);
    };
  },[accountId,role]);

  async function save(command) {
    const identity=session.current;
    if (!identity || identity.accountId!==accountId || identity.role!==role || identity.saving) return false;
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
        setProblem({accountId,role,status:reason.status,message:reason.message || "No se pudo guardar la marca.",command:canRetry?command:null});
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
    return save({accountId,role,id,field,value,revision:current.revision});
  }
  return {
    read:current?.read || [],saved:current?.saved || [],
    loading:Boolean(accountId && !current && !error),error:error?.message || "",errorStatus:error?.status,pending:Boolean(accountId && busy===accountId),
    toggleSaved:id=>mark("saved",id,!current?.saved.includes(id)),
    setRead:(id,value)=>mark("read",id,value),
    retry:()=>error?.command?save(error.command):session.current?.load()
  };
}
