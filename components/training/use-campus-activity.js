"use client";

import {useEffect,useState} from "react";
import {progressRequest} from "./course-progress";
import {playbackIsCurrent,readHomeForAccount,readLatestHomePlayback,startHomeRead} from "./home-read.mjs";

export function useHomeActivity(user,home,onSessionExpired) {
  const [state,setState]=useState(null), [attempt,setAttempt]=useState(0);
  const {id,role}=user;
  useEffect(()=>{
    let active;
    const account={id,role};
    async function read(initial) {
      active?.abort();
      const request=active=new AbortController();
      const {signal}=request;
      let update;
      try {
        const {model,revision}=await readHomeForAccount(initial || startHomeRead(signal),account,signal);
        if (signal.aborted) return;
        update={id,role,activity:model.activity,activityError:model.activity?"":"No se pudo recuperar tu actividad."};
        const refreshPlayback=role==="employee" && !playbackIsCurrent(revision);
        if (!refreshPlayback) {
          update.items=model.progress?.items;
          update.progressError=role==="employee" && !Array.isArray(update.items)?"No se pudo recuperar el progreso.":"";
        }
        setState(update);
        if (refreshPlayback) {
          const items=await readLatestHomePlayback(account,signal);
          if (!signal.aborted) setState({...update,items});
        }
      } catch(error) {
        if (signal.aborted) return;
        if ([401,403].includes(error.status)) {
          setState(null);
          onSessionExpired?.();
        } else if (update) {
          setState({...update,progressError:error.message});
        } else {
          setState(previous=>({id,role,activity:previous?.id===id && previous.role===role ? previous.activity : null,
            activityError:error.message,progressError:role==="employee"?error.message:""}));
        }
      }
    }
    const visible=()=>{if (document.visibilityState==="visible") read();};
    read(attempt===0?home:null);
    document.addEventListener("visibilitychange",visible);
    return ()=>{active?.abort();document.removeEventListener("visibilitychange",visible);};
  },[id,role,home,attempt,onSessionExpired]);
  const current=state?.id===id && state.role===role?state:null;
  const retry=()=>setAttempt(n=>n+1);
  return {
    activity:{result:current?.activity,error:current?.activityError,loading:!current,retry},
    progress:{items:current?.items,error:current?.progressError,loading:role==="employee" && !current?.items && !current?.progressError,retry}
  };
}

export function useCampusActivity(accountId,view) {
  const [state,setState]=useState(null), [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if (!accountId) return;
    let active;
    function load() {
      active?.abort();
      const request=active=new AbortController();
      progressRequest("/campus/actividad/api?view="+view,{signal:request.signal}).then(result=>{
        if (result.accountId!==accountId) throw Error("La cuenta ha cambiado. Vuelve a abrir el campus.");
        if (!request.signal.aborted) setState({accountId,view,result});
      }).catch(error=>{
        if (!request.signal.aborted) setState({accountId,view,error:error.message});
      });
    }
    const refresh=()=>{if (document.visibilityState==="visible") load();};
    load();
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active?.abort();document.removeEventListener("visibilitychange",refresh);};
  },[accountId,view,attempt]);
  const current=state?.accountId===accountId && state.view===view?state:null;
  return {result:current?.result,error:current?.error,loading:!current,retry:()=>{setState(null);setAttempt(n=>n+1);}};
}
