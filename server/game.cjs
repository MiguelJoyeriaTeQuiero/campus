'use strict';

const { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } = require('node:crypto');
const { activePersonIds } = require('./training.cjs');
const { sessionKey } = require('./auth.cjs');

const SESSION_LIFETIME = 12 * 60 * 60 * 1000;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SEEDS = [
  {
    id: 'en-el-mostrador',
    title: 'En el mostrador',
    description: 'Cuatro decisiones cotidianas sobre atención, producto y cuidado de las piezas.',
    questions: [
      ['mostrador-1', 'Una clienta busca una joya para regalar. ¿Qué te ayuda a empezar?', ['Enseñarle todas las vitrinas', 'Preguntarle por los gustos de quien la recibirá', 'Preparar primero el envoltorio', 'Empezar por la pieza más cara'], 1, 'Una pregunta abierta te permite seleccionar unas pocas piezas que encajen con la persona y la ocasión.'],
      ['mostrador-2', 'Tienes varias piezas sobre la bandeja. ¿Qué haces al cerrar la atención?', ['Guardar solo la pieza elegida', 'Esperar al cierre de la tienda', 'Comprobar las piezas y guardar la bandeja', 'Dejar la bandeja lista para la siguiente visita'], 2, 'La comprobación al final de cada atención permite detectar una diferencia mientras todavía se puede revisar.'],
      ['mostrador-3', 'Una persona pregunta cómo cuidar un acabado que desconoces. ¿Qué haces?', ['Consultar la ficha de la pieza', 'Recomendar el mismo tratamiento para todas', 'Sugerir un pulido intensivo', 'Cambiar de tema'], 0, 'La ficha y las indicaciones del fabricante permiten dar instrucciones apropiadas para el material y su acabado.'],
      ['mostrador-4', 'Al revisar una referencia encuentras una diferencia de stock. ¿Qué haces primero?', ['Ajustar la cifra sin comprobarla', 'Esperar a otra venta', 'Mover la pieza a otra bandeja', 'Revisar referencia y recuento antes de comunicar la diferencia'], 3, 'Comprueba que la referencia es correcta y verifica el recuento. Así comunicas una incidencia con información útil.']
    ]
  },
  {
    id: 'conoce-te-quiero',
    title: 'Conoce Te Quiero',
    description: 'Una ronda sobre la historia y la identidad que compartimos en tienda.',
    questions: [
      ['marca-1', '¿En qué año nació Te Quiero?', ['1978', '1988', '1998', '2008'], 1, 'Te Quiero nació en 1988 para acercar la joyería a todas las personas.'],
      ['marca-2', '¿Qué dos formas componen el símbolo de Te Quiero?', ['Un corazón y el infinito', 'Una estrella y una ola', 'Un diamante y una corona', 'Una alianza y una llave'], 0, 'El corazón representa el vínculo humano y el infinito, la durabilidad y la experiencia.'],
      ['marca-3', '¿Cuál es el color principal de nuestra identidad?', ['Oro', 'Blanco', 'Negro', 'Azul'], 3, 'El azul corporativo distingue los principales soportes de la marca.'],
      ['marca-4', '¿Qué expresa el lema de la marca?', ['Lujo reservado a unos pocos', 'La joya más grande', 'Reivindicando el valor de lo accesible desde 1988', 'Cada tienda, una marca diferente'], 2, 'El lema expresa el propósito de hacer accesible la joyería y recoge el legado de Te Quiero.']
    ]
  }
];

function initialState() {
  return {
    quizzes: SEEDS.map(({questions, ...details}) => ({
      ...details,
      questions: questions.map(([id, text, options, correctIndex, explanation]) => ({
        id, text, options: [...options], correctIndex, seconds: 20, explanation
      })),
      createdAt: null, updatedAt: null, seeded: true
    })),
    sessions: []
  };
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  error.statusCode = status;
  throw error;
}

function text(value, name, max, min = 1) {
  if (typeof value !== 'string') fail(400, 'Revisa el campo «' + name + '».');
  const result = value.normalize('NFC').trim();
  if (result.length < min || result.length > max) fail(400, '«' + name + '» debe tener entre ' + min + ' y ' + max + ' caracteres.');
  return result;
}

function key(value) {
  return value.trim().normalize('NFKC').toLocaleLowerCase('es-ES').replace(/\s+/g, ' ');
}

function quizDetails(body) {
  const title = text(body.title, 'Título', 100);
  const description = text(body.description ?? '', 'Descripción', 500, 0);
  if (!Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > 50) {
    fail(400, 'Añade entre 1 y 50 preguntas.');
  }
  const identifiers = new Set();
  const questions = body.questions.map((item, i) => {
    if (!item || typeof item !== 'object') fail(400, 'Revisa la pregunta ' + (i + 1) + '.');
    const prompt = text(item.text, 'Pregunta ' + (i + 1), 240);
    if (!Array.isArray(item.options) || item.options.length < 2 || item.options.length > 4) {
      fail(400, 'Cada pregunta necesita entre dos y cuatro respuestas.');
    }
    const options = item.options.map((answer, j) => text(answer, 'Respuesta ' + (j + 1), 110));
    if (new Set(options.map(key)).size !== options.length) fail(400, 'Las opciones de una pregunta deben ser distintas.');
    if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex >= options.length) {
      fail(400, 'Selecciona la respuesta correcta.');
    }
    if (!Number.isInteger(item.seconds) || item.seconds < 5 || item.seconds > 120) {
      fail(400, 'El tiempo debe estar entre 5 y 120 segundos.');
    }
    const id = item.id || randomUUID();
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || identifiers.has(id)) {
      fail(400, 'Cada pregunta debe tener un identificador propio.');
    }
    identifiers.add(id);
    return {id, text: prompt, options, correctIndex: item.correctIndex, seconds: item.seconds,
      explanation: text(item.explanation ?? '', 'Explicación', 500, 0)};
  });
  return {title, description, questions};
}

function requireAdmin(actor) {
  if (actor.role !== 'admin') fail(403, 'Esta acción corresponde al equipo de Personas.');
}

function requireGameActor(actor) {
  if (!actor?.id || !['employee', 'admin'].includes(actor.role)) {
    fail(401, 'Inicia sesión para acceder al concurso.');
  }
  return actor;
}

function requireHost(actor, session) {
  requireAdmin(actor);
  if (actor.id !== session.owner) fail(403, 'Solo quien presenta esta partida puede administrarla.');
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function seatOwner(player) {
  // Las plazas de empleados anteriores utilizaban employeeId; las anónimas no tienen titular.
  return player.accountId ?? player.employeeId;
}

function playerToken(player, loginKey) {
  return createHmac('sha256', player.credentialKey).update(loginKey).digest('base64url');
}

function playerFor(session, token, actor, loginKey) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const player = session.players.find(person => seatOwner(person) === actor.id);
  if (!player) return null;
  const valid = player.credentialKey
    ? timingSafeEqual(Buffer.from(token), Buffer.from(playerToken(player, loginKey)))
    : player.secret === tokenHash(token);
  return valid ? player : null;
}

// Numeric locators continue to identify previously stored results and seats.
function sessionId(session) { return session.id ?? session.pin; }

function findSession(state, id, actor) {
  const session = state.sessions.find(item => sessionId(item) === id);
  if (!session || !canAccessSession(session, actor)) fail(404, 'No encontramos una partida disponible para tu cuenta.');
  return session;
}

function canAccessSession(session, actor) {
  if (actor.role === 'admin' && actor.id === session.owner) return true;
  if (session.mode === 'rehearsal') return false;
  return (actor.role === 'employee' && session.recipientIds?.includes(actor.id)) ||
    session.players.some(player => seatOwner(player) === actor.id);
}

function participantName(actor, players) {
  const base = Array.from(actor.name?.trim() || 'Participante').slice(0, 48).join('');
  const used = new Set(players.map(player => key(player.name)));
  let name = base;
  for (let n = 2; used.has(key(name)); n++) name = base + ' (' + n + ')';
  return name;
}

function elapsed(session, now) {
  return now >= session.createdAt + SESSION_LIFETIME;
}

function pointsFor(question, optionIndex, responseMs) {
  if (optionIndex !== question.correctIndex) return 0;
  const fraction = Math.min(1, responseMs / (question.seconds * 1000));
  return Math.round(1000 * (1 - 0.5 * fraction));
}

function phaseAt(session, now) {
  if (session.phase === 'podium' || elapsed(session, now)) return 'podium';
  if (session.phase === 'question') {
    const votes = session.rounds[session.questionIndex].answers;
    if (now >= session.deadline || votes.length === session.players.length) return 'reveal';
  }
  return session.phase;
}

function openQuestion(session, index, now) {
  session.phase = 'question';
  session.questionIndex = index;
  session.deadline = now + session.quiz.questions[index].seconds * 1000;
  session.rounds.push({startedAt: now, answers: []});
}

function closeGame(session, now) {
  session.phase = 'podium';
  session.finishedAt = now;
  session.deadline = null;
}

function scoredRanking(session, visibleThrough) {
  const byId = new Map(session.players.map(player => [player.id, {id: player.id, name: player.name, score: 0, correctCount: 0}]));
  for (let i = 0; i <= visibleThrough; i++) {
    for (const answer of session.rounds[i].answers) {
      const entry = byId.get(answer.playerId);
      entry.score += answer.points;
      if (answer.points > 0) entry.correctCount++;
    }
  }
  const sorted = [...byId.values()].sort((a, b) => b.score - a.score || b.correctCount - a.correctCount || a.name.localeCompare(b.name, 'es'));
  let previous = null;
  for (const [i, entry] of sorted.entries()) {
    entry.rank = previous && previous.score === entry.score && previous.correctCount === entry.correctCount ? previous.rank : i + 1;
    previous = entry;
  }
  return sorted;
}

function countOptions(question, answers) {
  const counts = question.options.map(() => 0);
  for (const answer of answers) counts[answer.optionIndex]++;
  return counts;
}

function snapshot(session, now, me, host) {
  if (host && session.mode === 'rehearsal') me = session.players[0];
  const phase = phaseAt(session, now);
  const index = session.questionIndex;
  const revealed = ['reveal', 'ranking', 'podium'].includes(phase);
  const current = session.quiz.questions[index];
  const round = session.rounds[index];
  const answers = round?.answers || [];
  const myVote = me && answers.find(answer => answer.playerId === me.id);
  const ranking = scoredRanking(session, revealed ? index : index - 1);
  const myRank = me && ranking.find(player => player.id === me.id);
  let question = null;
  if (current) {
    const {id, text, options, seconds, correctIndex, explanation} = current;
    question = {id, text, options, seconds};
    if (revealed) Object.assign(question, {correctIndex, explanation});
  }
  return {
    id: sessionId(session), title: session.quiz.title, phase, questionIndex: index, questionCount: session.quiz.questions.length,
    ...(host ? {invitedCount: session.recipientIds?.length ?? null, supportsRehearsal: true} : {}),
    ...(session.mode === 'rehearsal' ? {mode: 'rehearsal', sourceSessionId: session.sourceSessionId} : {}),
    serverTime: now, deadline: phase === 'question' ? session.deadline : null, playerCount: session.players.length,
    answeredCount: answers.length, question,
    players: host && phase === 'lobby' ? session.players.map(({id,name}) => ({id,name})) : [],
    ranking: revealed ? ranking : [], counts: revealed && current ? countOptions(current, answers) : [],
    me: me ? {...myRank, answered: Boolean(myVote), optionIndex: myVote?.optionIndex ?? null, earned: revealed ? (myVote?.points ?? 0) : null} : null,
    results: phase === 'podium' && host ? session.rounds.map((row, i) => {
      const q = session.quiz.questions[i];
      const counts = countOptions(q, row.answers);
      return {questionId: q.id, text: q.text, options: q.options, counts, correctIndex: q.correctIndex,
        answeredCount: row.answers.length, correctCount: counts[q.correctIndex], playerCount: session.players.length,
        averageResponseMs: row.answers.length ? Math.round(row.answers.reduce((sum, a) => sum + a.responseMs, 0) / row.answers.length) : null};
    }) : []
  };
}

function sessionSummary(session, now) {
  return {id: sessionId(session), title: session.quiz.title, phase: phaseAt(session, now),
    players: session.players.length, questionCount: session.quiz.questions.length, createdAt: session.createdAt,
    finishedAt: session.finishedAt ?? (elapsed(session, now) ? session.createdAt + SESSION_LIFETIME : null)};
}

function employeeHistory(sessions, employeeId, now) {
  const history = [];
  for (const session of sessions) {
    if (session.mode === 'rehearsal' || phaseAt(session, now) !== 'podium' || !session.rounds.length) continue;
    const seat = session.players.find(player => seatOwner(player) === employeeId);
    if (!seat) continue;
    const result = scoredRanking(session, session.questionIndex).find(entry => entry.id === seat.id);
    history.push({
      id: sessionId(session), title: session.quiz.title, finishedAt: session.finishedAt ?? session.createdAt + SESSION_LIFETIME,
      rank: result.rank, playerCount: session.players.length, correctCount: result.correctCount,
      questionCount: session.rounds.length, score: result.score
    });
  }
  return history.sort((a, b) => b.finishedAt - a.finishedAt);
}

function invitationsFor(sessions, actor) {
  const now = Date.now();
  const invitations = [];
  for (const session of sessions) {
    if (session.mode === 'rehearsal') continue;
    const phase = phaseAt(session, now);
    if (phase === 'podium' || !canAccessSession(session, actor)) continue;
    const joined = session.players.some(player => seatOwner(player) === actor.id);
    invitations.push({sessionId: sessionId(session), title: session.quiz.title, phase, createdAt: session.createdAt,
      questionCount: session.quiz.questions.length, joined, canJoin: joined || phase === 'lobby'});
  }
  return invitations.sort((a,b) => b.createdAt - a.createdAt);
}

async function handleGame({method, parts, body = {}, actor = null, token = '', store, request}) {
  requireGameActor(actor);
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'El contenido de la solicitud no es válido.');
  const [area, id, action] = parts;
  if (parts.length > 3) fail(404, 'Esta ruta de juego no existe.');
  const privateRoute = area === 'rehearsals';
  if (privateRoute) {
    requireAdmin(actor);
    if (action && !['answer', 'advance', 'finish'].includes(action)) fail(404, 'Esta acción de ensayo no existe.');
    const expectedMethod = id && !action ? 'GET' : 'POST';
    if (method !== expectedMethod) fail(405, 'Operación no disponible.');
    if (!id) body = {...body, mode: 'rehearsal'};
  }
  const demo = process.env.TQ_DEMO === '1';
  const readTeam = () => demo
    ? require('./demo-game.cjs').readDemoGame(store, initialState(), elapsed, pointsFor)
    : store.read('game', initialState());
  // Older team servers share this database and list every room in their own collection.
  const read = privateRoute ? () => store.read('game-rehearsals', {sessions: []}) : readTeam;
  const change = async callback => {
    if (privateRoute) return store.update('game-rehearsals', {sessions: []}, callback);
    if (demo) await readTeam();
    return store.update('game', initialState(), callback);
  };

  if (area === 'push') return require('./web-push.cjs').handlePush({method,parts:parts.slice(1),body,actor,store});

  if (area === 'invitations' && parts.length === 1) {
    if (method !== 'GET') fail(405, 'Operación no disponible.');
    if (actor.role !== 'employee') fail(403, 'Las invitaciones corresponden al perfil de empleado.');
    return {invitations: invitationsFor((await read()).sessions, actor)};
  }

  if (area === 'mine' && !id) {
    if (method !== 'GET') fail(405, 'Operación no disponible.');
    if (actor.role !== 'employee') fail(403, 'Esta vista corresponde al expediente de empleado.');
    const {sessions} = await read();
    return {sessions: employeeHistory(sessions, actor.id, Date.now())};
  }

  if (area === 'quizzes' && !action) {
    requireAdmin(actor);
    if (method === 'GET') {
      const {quizzes} = await read();
      if (!id) return {quizzes, supportsRehearsal: true};
      const quiz = quizzes.find(q => q.id === id);
      if (!quiz) fail(404, 'No encontramos este cuestionario.');
      return {quiz};
    }
    if (method === 'POST' && !id) {
      const details = quizDetails(body);
      return change(state => {
        const now = Date.now();
        const quiz = {id: randomUUID(), ...details, owner: actor.id, createdAt: now, updatedAt: now, seeded: false};
        state.quizzes.unshift(quiz);
        return {quiz};
      });
    }
    if (method === 'PUT' && id) {
      const details = quizDetails(body);
      return change(state => {
        const quiz = state.quizzes.find(item => item.id === id);
        if (!quiz) fail(404, 'No encontramos este cuestionario.');
        Object.assign(quiz, details, {updatedAt: Date.now()});
        return {quiz};
      });
    }
    if (method === 'DELETE' && id) {
      return change(state => {
        const index = state.quizzes.findIndex(item => item.id === id);
        if (index < 0) fail(404, 'No encontramos este cuestionario.');
        state.quizzes.splice(index, 1);
        return {deleted: true};
      });
    }
  }

  if (area !== 'sessions' && !privateRoute) fail(404, 'Esta ruta de juego no existe.');
  if (!id) {
    requireAdmin(actor);
    if (method === 'GET') {
      const {sessions} = await read();
      const now = Date.now();
      return {sessions: sessions.filter(s => s.owner === actor.id && s.mode !== 'rehearsal')
        .map(s => sessionSummary(s, now)).sort((a,b) => b.createdAt - a.createdAt)};
    }
    if (method === 'POST') {
      const {requestId, quizId, sourceSessionId, mode = 'team'} = body;
      if (requestId !== undefined && (typeof requestId !== 'string' || !uuidPattern.test(requestId))) {
        fail(400, 'La solicitud para abrir la partida no es válida.');
      }
      if (!['team', 'rehearsal'].includes(mode)) fail(400, 'Elige una partida de equipo o un ensayo individual.');
      const rehearsal = mode === 'rehearsal';
      if (sourceSessionId !== undefined) {
        if (!rehearsal || quizId !== undefined || typeof sourceSessionId !== 'string' ||
            (!uuidPattern.test(sourceSessionId) && !/^\d{6}$/.test(sourceSessionId))) {
          fail(400, 'Selecciona una única sala de origen para el ensayo.');
        }
      } else if (typeof quizId !== 'string' || !quizId.trim()) {
        fail(400, 'Selecciona el cuestionario que quieres abrir.');
      }
      const recipientIds = rehearsal ? [] : (await activePersonIds(store)).filter(id => id !== actor.id);
      const sourceState = privateRoute ? await readTeam() : null;
      const {session, created} = await change(state => {
        if (requestId) {
          const previous = state.sessions.find(room => room.owner === actor.id && room.requestId === requestId);
          if (previous) {
            if ((previous.mode ?? 'team') !== mode || previous.sourceSessionId !== sourceSessionId ||
                (quizId !== undefined && previous.quiz.id !== quizId)) {
              fail(409, 'Esta solicitud ya se utilizó para otra partida.');
            }
            return {session: previous, created: false};
          }
        }
        let quiz;
        if (sourceSessionId !== undefined) {
          const source = findSession(sourceState ?? state, sourceSessionId, actor);
          requireHost(actor, source);
          quiz = source.quiz;
        } else {
          quiz = (sourceState ?? state).quizzes.find(q => q.id === quizId);
        }
        if (!quiz) fail(404, 'No encontramos el cuestionario que quieres presentar.');
        const session = {id: randomUUID(), requestId, owner: actor.id, quiz: structuredClone(quiz),
          recipientIds, createdAt: Date.now(), phase: 'lobby', questionIndex: -1, deadline: null,
          finishedAt: null, players: [], rounds: []};
        if (rehearsal) {
          session.mode = 'rehearsal';
          if (sourceSessionId !== undefined) session.sourceSessionId = sourceSessionId;
          session.players.push({id: randomUUID(), accountId: actor.id, name: participantName(actor, [])});
          openQuestion(session, 0, session.createdAt);
          state.sessions = state.sessions.filter(room => room.mode !== 'rehearsal' || !elapsed(room, session.createdAt));
        }
        state.sessions.push(session);
        return {session, created: true};
      });
      if (created && recipientIds.length) {
        void require('./web-push.cjs').sendGameInvitations({store, recipientIds}).catch(() => {});
      }
      return rehearsal ? {id: session.id} : {id: session.id, invitedCount: session.recipientIds.length};
    }
    fail(405, 'Operación no disponible.');
  }

  if (!uuidPattern.test(id) && !/^\d{6}$/.test(id)) fail(404, 'No encontramos una partida disponible para tu cuenta.');
  const loginKey = request ? sessionKey(request) : actor.id;
  if (method === 'GET') {
    const session = findSession(await read(), id, actor);
    const now = Date.now();
    if (action === 'public') {
      if (session.mode === 'rehearsal') fail(404, 'Este ensayo solo se abre desde la vista de presentación.');
      const phase = phaseAt(session, now);
      const joined = session.players.some(player => seatOwner(player) === actor.id);
      return {id, title: session.quiz.title, phase, playerCount: session.players.length, joined,
        questionCount: session.quiz.questions.length, canJoin: phase !== 'podium' && (joined || (phase === 'lobby' && session.recipientIds?.includes(actor.id) === true))};
    }
    if (action) fail(404, 'Esta ruta de juego no existe.');
    const me = playerFor(session, token, actor, loginKey);
    if (!me) {
      if (token) fail(401, 'La credencial de jugador no es válida.');
      requireHost(actor, session);
    }
    return snapshot(session, now, me, !me);
  }

  if (method !== 'POST') fail(405, 'Operación no disponible.');
  return change(state => {
    const session = findSession(state, id, actor);
    const now = Date.now();
    const phase = phaseAt(session, now);
    if (action === 'join') {
      if (session.mode === 'rehearsal') fail(403, 'El ensayo se juega desde la vista de presentación.');
      const me = playerFor(session, token, actor, loginKey);
      if (token && !me) fail(401, 'La credencial de jugador no es válida.');
      if (me) return {token, playerId: me.id, id};
      const ownSeat = session.players.find(player => seatOwner(player) === actor.id);
      if (ownSeat) {
        if (ownSeat.credentialKey) return {token: playerToken(ownSeat, loginKey), playerId: ownSeat.id, id};
        const replacement = randomBytes(32).toString('base64url');
        ownSeat.secret = tokenHash(replacement);
        return {token: replacement, playerId: ownSeat.id, id};
      }
      if (actor.role !== 'employee' || !session.recipientIds?.includes(actor.id)) fail(403, 'Necesitas una invitación para participar.');
      if (phase !== 'lobby') fail(409, 'Las inscripciones a esta partida están cerradas.');
      const player = {id: randomUUID(), accountId: actor.id, name: participantName(actor, session.players),
        credentialKey: randomBytes(32).toString('base64url')};
      session.players.push(player);
      return {token: playerToken(player, loginKey), playerId: player.id, id};
    }

    if (action === 'answer') {
      const player = session.mode === 'rehearsal' && !token ? session.players[0] : playerFor(session, token, actor, loginKey);
      if (!player) fail(401, 'Vuelve a entrar con tu credencial de jugador.');
      const question = session.quiz.questions[session.questionIndex];
      if (!question || body.questionId !== question.id) fail(409, 'La pregunta ya ha cambiado.');
      const round = session.rounds[session.questionIndex];
      const previous = round.answers.find(a => a.playerId === player.id);
      if (previous) {
        if (previous.optionIndex === body.optionIndex) return {accepted: true, duplicate: true};
        fail(409, 'Tu respuesta ya está registrada.');
      }
      if (phase !== 'question') fail(409, 'El tiempo de respuesta ha terminado.');
      if (!Number.isInteger(body.optionIndex) || body.optionIndex < 0 || body.optionIndex >= question.options.length) {
        fail(400, 'Selecciona una de las respuestas disponibles.');
      }
      const responseMs = Math.max(0, now - round.startedAt);
      const points = pointsFor(question, body.optionIndex, responseMs);
      round.answers.push({playerId: player.id, optionIndex: body.optionIndex, points, responseMs});
      return {accepted: true};
    }

    requireHost(actor, session);
    if (action === 'finish') {
      if (session.phase !== 'podium') closeGame(session, Math.min(now, session.createdAt + SESSION_LIFETIME));
      return snapshot(session, now, null, true);
    }
    if (action !== 'advance') fail(404, 'Esta ruta de juego no existe.');
    if (!Number.isInteger(body.questionIndex) || !['lobby','question','reveal','ranking','podium'].includes(body.fromPhase)) {
      fail(400, 'La pantalla de presentación necesita actualizar su estado.');
    }
    if (body.fromPhase !== phase || body.questionIndex !== session.questionIndex) return snapshot(session, now, null, true);
    if (phase === 'lobby') {
      if (!session.players.length) fail(409, 'Espera a que se incorpore al menos una persona.');
      openQuestion(session, 0, now);
    } else if (phase === 'question') {
      session.phase = 'reveal'; session.deadline = null;
    } else if (phase === 'reveal') {
      session.phase = 'ranking'; session.deadline = null;
    } else if (phase === 'ranking') {
      const next = session.questionIndex + 1;
      if (next < session.quiz.questions.length) openQuestion(session, next, now);
      else closeGame(session, now);
    }
    return snapshot(session, now, null, true);
  });
}

module.exports = { handleGame, requireGameActor, starterQuizzes:()=>initialState().quizzes };

