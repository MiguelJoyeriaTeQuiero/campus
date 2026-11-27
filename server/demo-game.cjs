'use strict';

const {randomBytes} = require('node:crypto');
const {activePersonIds} = require('./training.cjs');

const VERSION = 1;
const HOST = 'admin';
const OPEN_ID = '3bf16ab2-f451-47a0-8d45-d901bac02001';
const FINISHED_ID = '3bf16ab2-f451-47a0-8d45-d901bac02002';

const handover = {
  id: 'demo-relevo-turno', title: 'El relevo de turno',
  description: 'Tres situaciones para que el siguiente turno pueda continuar una gestión sin perder el hilo.',
  questions: [
    {
      id: 'relevo-1', text: 'Una clienta volverá esta tarde a por un encargo. ¿Qué dejas escrito al cambiar de turno?',
      options: ['Que pasará una clienta', 'La referencia del encargo, su estado y el siguiente paso', 'Solo la hora de salida de tu turno'],
      correctIndex: 1, seconds: 25, explanation: 'Con la referencia, el estado y la acción pendiente, la siguiente persona puede localizar el encargo y continuar la atención.'
    },
    {
      id: 'relevo-2', text: 'Al recibir el turno encuentras dos notas distintas sobre la misma pieza. ¿Qué haces?',
      options: ['Elegir la nota más corta', 'Borrar ambas notas', 'Contrastar la referencia con el registro y aclarar la diferencia'],
      correctIndex: 2, seconds: 20, explanation: 'Comprobar el registro y confirmar la diferencia con quien llevó la gestión evita transmitir instrucciones contradictorias.'
    },
    {
      id: 'relevo-3', text: '¿Cómo compruebas que ha quedado claro quién hará la llamada pendiente?',
      options: ['Acordar una persona y una hora y anotarlas en el relevo', 'Confiar en que alguien llamará', 'Trasladarla al siguiente día'],
      correctIndex: 0, seconds: 15, explanation: 'Acordar quién llama y cuándo permite hacer seguimiento y evita llamadas duplicadas.'
    }
  ]
};

const inventory = {
  id: 'demo-inventario-equipo', title: 'Inventario en equipo',
  description: 'Tres decisiones de tienda sobre recuento, referencias y seguimiento de diferencias.',
  questions: [
    {
      id: 'inventario-1', text: 'Dos anillos se parecen a simple vista. ¿Qué dato usas para contarlos por separado?',
      options: ['El color de la bandeja', 'La referencia y la variante de cada pieza', 'La posición en la vitrina', 'El orden de llegada'],
      correctIndex: 1, seconds: 20, explanation: 'La referencia y la variante permiten distinguir piezas visualmente parecidas y registrarlas en la línea correcta.'
    },
    {
      id: 'inventario-2', text: 'El recuento de una referencia da una unidad menos que el registro. ¿Cuál es tu primer paso?',
      options: ['Cambiar la cifra de inmediato', 'Contar otra referencia', 'Repetir el recuento y revisar los movimientos de esa referencia'],
      correctIndex: 2, seconds: 25, explanation: 'Una segunda comprobación permite distinguir una diferencia de registro de un error al contar.'
    },
    {
      id: 'inventario-3', text: 'Al terminar el turno queda una diferencia en revisión. ¿Qué necesita saber la persona que continúa?',
      options: ['Qué referencia es, qué se comprobó y qué queda pendiente', 'Solo el número total de piezas de la tienda', 'Qué bandeja se contó primero'],
      correctIndex: 0, seconds: 15, explanation: 'Documentar las comprobaciones permite retomar la incidencia sin repetir el trabajo.'
    }
  ]
};

function quizRecord(details, now) {
  return {...structuredClone(details), owner: HOST, createdAt: now, updatedAt: now, seeded: false};
}

function room(id, quiz, createdAt, recipientIds) {
  return {id, owner: HOST, quiz: structuredClone(quiz), recipientIds: [...recipientIds], createdAt,
    phase: 'lobby', questionIndex: -1, deadline: null, finishedAt: null, players: [], rounds: []};
}

function finishedRoom(quiz, createdAt, recipients, pointsFor) {
  const session = room(FINISHED_ID, quiz, createdAt, recipients);
  // Each column follows the same player through all three rounds.
  const people = [
    ['3bf16ab2-f451-47a0-8d45-d901bac03001', 'celia', 'Celia Ortega'],
    ['3bf16ab2-f451-47a0-8d45-d901bac03002', 'marta', 'Marta'],
    ['3bf16ab2-f451-47a0-8d45-d901bac03003', 'sara', 'Sara Medina']
  ];
  const responses = [
    [[1, 4200], [1, 6800], [1, 5100]],
    [[2, 6100], [1, 7900], [0, 8400]],
    [[0, 3500], [0, 8200]]
  ];
  session.players = people.map(([id, accountId, name]) => ({
    id, accountId, name, credentialKey: randomBytes(32).toString('base64url')
  }));
  for (const player of session.players) {
    if (!session.recipientIds.includes(player.accountId)) session.recipientIds.push(player.accountId);
  }
  session.rounds = quiz.questions.map((question, roundIndex) => ({
    startedAt: createdAt + (roundIndex + 1) * 60000,
    answers: responses[roundIndex].map(([optionIndex, responseMs], playerIndex) => ({
      playerId: session.players[playerIndex].id, optionIndex, responseMs,
      points: pointsFor(question, optionIndex, responseMs)
    })).sort((a, b) => a.responseMs - b.responseMs)
  }));
  session.phase = 'podium';
  session.questionIndex = session.rounds.length - 1;
  session.finishedAt = createdAt + (session.rounds.length + 1) * 60000;
  return session;
}

function untouchedLobby(state, now, elapsed) {
  const lobby = state.sessions.find(s => s.id === OPEN_ID && s.demoPracticeRoom === true);
  return lobby && lobby.phase === 'lobby' && !lobby.finishedAt && !lobby.players.length &&
    !lobby.rounds.length && elapsed(lobby, now) ? lobby : null;
}

async function readDemoGame(store, initial, elapsed, pointsFor) {
  const current = await store.read('game', initial);
  const due = state => (state.demoGameVersion ?? 0) < VERSION;
  if (!due(current) && !untouchedLobby(current, Date.now(), elapsed)) return current;

  const recipients = due(current) ? await activePersonIds(store) : [];
  return store.update('game', initial, state => {
    const now = Date.now();
    if (due(state)) {
      const twoDaysAgo = now - 2 * 86400000;
      const quizzes = [handover, inventory].map(quiz => quizRecord(quiz, twoDaysAgo - 86400000));
      for (const quiz of quizzes) {
        if (!state.quizzes.some(q => q.id === quiz.id)) state.quizzes.push(quiz);
      }
      if (!state.sessions.some(s => s.id === FINISHED_ID)) {
        state.sessions.push(finishedRoom(quizzes[1], twoDaysAgo, recipients, pointsFor));
      }
      if (!state.sessions.some(s => s.id === OPEN_ID)) {
        const lobby = room(OPEN_ID, quizzes[0], now, recipients);
        lobby.demoPracticeRoom = true;
        state.sessions.push(lobby);
      }
      state.demoGameVersion = VERSION;
    } else {
      // Keep the invitation discoverable on a later visit without reopening a game anybody used.
      const lobby = untouchedLobby(state, now, elapsed);
      if (lobby) lobby.createdAt = now;
    }
    return state;
  });
}

module.exports = {readDemoGame};
