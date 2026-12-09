import { emptyWelcomeProgress } from "../../shared/welcome-content.mjs";

async function request(method, payload) {
  const response = await fetch("/api/training/onboardings", {
    method, credentials: "same-origin", cache: "no-store",
    ...(payload && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
    ...(method === "PATCH" && { keepalive: true })
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.message || "No se pudo guardar o consultar la acogida."), { status: response.status });
  }
  return result;
}

export const onboardingRepository = {
  list: async () => (await request("GET")).sessions,
  create: async input => (await request("POST", input)).session,
  save: async input => (await request("PATCH", input)).session
};

export function newOnboardingId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (b, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + b.toString(16).padStart(2, "0")).join("");
}

// Only the self-contained HTML opts into device storage. The signed-in campus always uses the API.
export function createOfflineOnboardingRepository() {
  let connection;
  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const opening = indexedDB.open("te-quiero-acogidas-rrhh", 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore("sessions", { keyPath: "id" });
        opening.onerror = () => reject(new Error("Este navegador no permite guardar acogidas en este archivo."));
        opening.onsuccess = () => {
          const db = opening.result;
          db.onversionchange = () => { db.close(); connection = undefined; };
          resolve(db);
        };
      }).catch(error => { connection = undefined; throw error; });
    }
    return connection;
  }
  async function transaction(mode, read, apply) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("sessions", mode);
      const store = tx.objectStore("sessions");
      const readOp = read(store);
      let result, failure;
      readOp.onsuccess = () => {
        try { result = apply(readOp.result, store); }
        catch (error) { failure = error; tx.abort(); }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || new Error("No se pudo guardar la acogida en este navegador."));
    });
  }
  return {
    local: true,
    list: () => transaction("readonly", store => store.getAll(), rows => rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))),
    create: input => transaction("readwrite", store => store.get(input.id), (existing, store) => {
      if (existing) return existing;
      const stamp = new Date().toISOString();
      const session = { ...input, status: "in_progress", version: 1, startedAt: stamp, updatedAt: stamp,
        finishedAt: null, progress: emptyWelcomeProgress() };
      store.add(session);
      return session;
    }),
    save: input => transaction("readwrite", store => store.get(input.id), (existing, store) => {
      if (!existing) throw new Error("No se encuentra esta acogida en el navegador.");
      if (existing.status === input.status && JSON.stringify(existing.progress) === JSON.stringify(input.progress)) return existing;
      if (existing.version !== input.version) throw Object.assign(new Error("La acogida ha cambiado en otra pestaña."), { status: 409 });
      const stamp = new Date().toISOString();
      const status = existing.status === "completed" ? existing.status : input.status;
      const session = { ...existing, progress: input.progress, status, updatedAt: stamp, version: existing.version + 1,
        finishedAt: status === "completed" ? (existing.finishedAt || stamp) : null };
      store.put(session);
      return session;
    })
  };
}

// One writer per open session. A response can advance the revision without replacing later edits.
export function createProgressWriter(repository, initial, changed, failed) {
  let confirmed = initial, desired = initial, running = null, timer;
  async function drain() {
    while (desired !== confirmed) {
      const snapshot = desired;
      const saved = await repository.save({ id: confirmed.id, version: confirmed.version,
        progress: snapshot.progress, status: snapshot.status });
      confirmed = saved;
      if (desired === snapshot) desired = saved;
      else desired = { ...saved, status: desired.status, progress: desired.progress };
      changed(desired);
    }
  }
  function flush() {
    clearTimeout(timer);
    if (running) return running.then(() => desired === confirmed ? undefined : flush());
    if (desired === confirmed) return Promise.resolve();
    running = drain().finally(() => { running = null; });
    return running;
  }
  return {
    get dirty() { return desired !== confirmed; },
    get current() { return desired; },
    flush,
    update(progress, status) {
      const before = desired;
      desired = { ...desired, progress, status: status || desired.status };
      changed(desired);
      clearTimeout(timer);
      const typing = before.progress.other !== progress.other || before.progress.reason !== progress.reason;
      if (typing && !repository.local) timer = setTimeout(() => flush().catch(failed), 330);
      else flush().catch(failed);
    }
  };
}
