import {waitForGuideWrites} from "./guide-pending-writes.mjs";

const catalogLifetime=2*60*1000;
let current=null, generation=0;

export function clearGuideContent() {
  current=null;
  generation++;
}

export function assertGuideProgress(model,accountId,role) {
  if (model?.accountId!==accountId || model.role!==role) {
    throw Object.assign(Error("La cuenta ha cambiado. Vuelve a abrir la guía."),{status:403});
  }
  if (!Number.isSafeInteger(model.revision) || !Array.isArray(model.read) || !Array.isArray(model.saved)) {
    throw Error("No se pudieron confirmar tus marcas de lectura.");
  }
  return model;
}

// Each visit authenticates on the server and gets current progress. Only the
// editorial text and plate references can be reused by the same signed-in role.
export async function readGuideSession(signal,fetchSession=fetch) {
  const ticket=++generation;
  function checkActive() {
    signal.throwIfAborted();
    if (ticket!==generation) throw new DOMException("La navegación ha cambiado.","AbortError");
  }
  await waitForGuideWrites();
  checkActive();
  const cached=current?.expires>Date.now()?current:null;
  const headers=cached?{
    "x-tq-guide-account":encodeURIComponent(cached.accountId),"x-tq-guide-role":cached.role,"x-tq-guide-version":cached.version
  }:{};
  const response=await fetchSession("/campus/guia/sesion",{credentials:"same-origin",cache:"no-store",headers,signal});
  checkActive();
  const body=await response.json().catch(()=>null);
  checkActive();
  if (!response.ok) {
    if (response.status===401 || response.status===403) clearGuideContent();
    throw Object.assign(Error(body?.message || "No se pudo abrir la guía."),{status:response.status});
  }
  const {user,version}=body || {};
  const sameEntry=cached && user?.id===cached.accountId && user.role===cached.role && version===cached.version;
  let catalog=body?.catalog;
  if (!catalog && sameEntry) catalog=cached.catalog;
  if (!user?.id || !["employee","admin"].includes(user.role) || !version || !catalog?.chapters?.length || !catalog.plates) {
    clearGuideContent();
    throw Error("No se pudo confirmar la guía de esta cuenta.");
  }
  let progress;
  try {
    progress=body.progress===null && body.progressError?null:assertGuideProgress(body.progress,user.id,user.role);
  } catch (error) {
    clearGuideContent();
    throw error;
  }
  current={accountId:user.id,role:user.role,version,catalog,expires:sameEntry && !body.catalog?cached.expires:Date.now()+catalogLifetime};
  return {user,guide:{...catalog,progress,progressError:body.progressError || ""}};
}
