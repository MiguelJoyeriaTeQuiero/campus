const writes=new Set();
let playbackRevision=0;

export function trackPlaybackWrite(write) {
  ++playbackRevision;
  writes.add(write);
  const remove=()=>writes.delete(write);
  write.then(remove,remove);
}

export const waitForPlaybackWrites=()=>Promise.allSettled([...writes]);
export const playbackIsCurrent=revision=>!writes.size && revision===playbackRevision;

async function json(responsePromise,signal) {
  const response=await responsePromise;
  const body=await response.json().catch(()=>null);
  signal.throwIfAborted();
  if (!response.ok || !body) throw Object.assign(Error(body?.message || "No se pudo recuperar tu actividad."),{status:response.status});
  return body;
}

function get(url,signal) {
  return fetch(url,{credentials:"same-origin",cache:"no-store",signal});
}

export function startHomeRead(signal) {
  const result=json(get("/campus/actividad/api?view=dashboard",signal),signal);
  result.catch(()=>{}); // Navigation can be abandoned before the dashboard mounts.
  return {result,playbackRevision:writes.size ? null : playbackRevision};
}

function sameAccount(model,user) {
  return model?.accountId===user.id && model.role===user.role;
}

function changedAccount() {
  return Object.assign(Error("La cuenta ha cambiado. Vuelve a abrir el campus."),{status:403});
}

export async function readHomeForAccount(load,user,signal) {
  let model;
  try {
    model=await load.result;
  } catch (error) {
    // The early read may have used a session that changed before the panel opened.
    if (error.status!==401 && error.status!==403) throw error;
  }
  signal.throwIfAborted();
  if (!sameAccount(model,user)) {
    load=startHomeRead(signal);
    model=await load.result;
    if (!sameAccount(model,user)) throw changedAccount();
  }
  if (model.activity && model.activity.accountId!==user.id) throw changedAccount();
  return {model,revision:load.playbackRevision};
}

// Leaving a playing video can queue its final position after the link was clicked.
export async function readLatestHomePlayback(user,signal) {
  let revision,model;
  do {
    await waitForPlaybackWrites();
    signal.throwIfAborted();
    revision=playbackRevision;
    model=await json(get("/campus/aprendizaje/progreso?view=home",signal),signal);
    if (!sameAccount(model,user)) throw changedAccount();
  } while (!playbackIsCurrent(revision));
  if (!Array.isArray(model.items)) throw Error("No se pudo recuperar el progreso.");
  return model.items;
}
