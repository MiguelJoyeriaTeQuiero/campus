'use client';

import { api, rehearsalApi } from './shared';

const attempts = new Map();
const inFlight = new Map();

function newRequestId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function requestIdFor(key) {
  const existing = attempts.get(key);
  if (existing) return existing;
  let requestId;
  try { requestId = sessionStorage.getItem(key); } catch {}
  requestId ||= newRequestId();
  attempts.set(key, requestId);
  try { sessionStorage.setItem(key, requestId); } catch {}
  return requestId;
}

export async function openGame({ userId, quizId, sourceSessionId, rehearsal = false }) {
  // Keep the original storage key for outstanding team-game retries.
  const key = rehearsal
    ? 'tq-game-rehearsal-' + JSON.stringify([userId, quizId ?? null, sourceSessionId ?? null])
    : 'tq-game-launch-' + userId + '-' + quizId;
  const pending = inFlight.get(key);
  if (pending) return pending;

  const data = { requestId: requestIdFor(key) };
  if (sourceSessionId) data.sourceSessionId = sourceSessionId;
  else data.quizId = quizId;

  const options = { method: 'POST', data };
  const request = rehearsal ? rehearsalApi('', options) : api('game/sessions', options);
  const launch = request.then(session => {
    if (!session?.id) throw new Error('No se pudo abrir la partida. Vuelve a intentarlo.');
    attempts.delete(key);
    try { sessionStorage.removeItem(key); } catch {}
    return session;
  });
  inFlight.set(key, launch);
  try { return await launch; }
  finally { inFlight.delete(key); }
}
