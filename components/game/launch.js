'use client';

import { api, rehearsalApi } from './shared';
import {newRequestId} from '../request-id';

const attempts = new Map();
const inFlight = new Map();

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
