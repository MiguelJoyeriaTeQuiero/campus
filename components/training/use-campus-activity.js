"use client";

import {useEffect,useState} from "react";
import {progressRequest} from "./course-progress";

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
