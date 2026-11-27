'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID,createHash} = require('node:crypto');
const {handleGame} = require('../server/game.cjs');
process.env.TQ_DEMO = '0';

const host = {id:'formadora', role:'admin', name:'Celia'};
const employee = {id:'ana-personal',role:'employee',name:'Ana'};
const colleague = {id:'luis-personal',role:'employee',name:'Luis'};
const question = {text:'¿Qué color identifica a Te Quiero?', options:['Azul','Rojo'], correctIndex:0, seconds:20, explanation:'El azul es el color principal.'};

// The transaction queue mirrors the contract of both database adapters.
function fixture(people = [employee, colleague]) {
  const data = new Map([['training', {people: people.map(person => ({active: true, ...person}))}]]);
  let queue = Promise.resolve();
  const store = {
    async read(name, initial) { await queue; return structuredClone(data.get(name) ?? initial); },
    update(name, initial, fn) {
      const operation = queue.then(() => {
        const draft = structuredClone(data.get(name) ?? initial);
        const result = fn(draft);
        data.set(name, draft);
        return structuredClone(result);
      });
      queue = operation.catch(() => {});
      return operation;
    }
  };
  function api(method, path, body = {}, actor = host, token = '') {
    return handleGame({method, parts:path.split('/'), body, actor, token, store});
  }
  async function setup(questions = [question]) {
    const {quiz} = await api('POST','quizzes',{title:'Prueba',questions});
    const {id} = await api('POST','sessions',{quizId:quiz.id});
    return {quiz,id,base:'sessions/'+id};
  }
  return {api,setup,store};
}

test('la sala conserva el cuestionario publicado y la solución se revela al cerrar la ronda', async () => {
  const {api,setup} = fixture();
  const {base,id,quiz} = await setup();
  assert.match(id,/^[a-f\d-]{36}$/);
  await api('PUT','quizzes/'+quiz.id,{title:'Edición posterior',questions:[{...question,correctIndex:1}]});
  assert.equal((await api('GET',base+'/public',{},employee)).title,'Prueba');

  const ana = await api('POST',base+'/join',{name:'Ana'},employee);
  const luis = await api('POST',base+'/join',{name:'Luis'},colleague);
  const pending = await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  assert.equal(pending.phase,'question');
  assert.equal(pending.question.correctIndex,undefined);
  assert.equal(pending.question.explanation,undefined);

  const [a,b] = await Promise.all([0,0].map(optionIndex => api('POST',base+'/answer',
    {questionId:pending.question.id,optionIndex},employee,ana.token)));
  assert.ok(a.accepted && b.accepted);
  const view = await api('GET',base,{},employee,ana.token);
  assert.equal(view.answeredCount,1);
  assert.equal(view.me.id,ana.playerId);
  assert.equal(view.me.answered,true);
  assert.equal(view.me.score,0);
  assert.equal(view.me.earned,null);
  assert.deepEqual(view.ranking,[]);
  await assert.rejects(api('POST',base+'/answer',{questionId:pending.question.id,optionIndex:1},employee,ana.token),{status:409});
  await api('POST',base+'/answer',{questionId:pending.question.id,optionIndex:1},colleague,luis.token);

  const reveal = await api('GET',base,{},colleague,luis.token);
  assert.equal(reveal.phase,'reveal');
  assert.equal(reveal.question.correctIndex,0);
  assert.deepEqual(reveal.counts,[1,1]);
  assert.equal(reveal.me.earned,0);
  const anaResults = await api('GET',base,{},employee,ana.token);
  assert.ok(anaResults.me.earned >= 500 && anaResults.me.earned <= 1000);
  assert.equal(anaResults.me.rank,1);
  assert.equal((await api('POST',base+'/advance',{fromPhase:'question',questionIndex:0})).phase,'reveal');
  assert.equal((await api('POST',base+'/advance',{fromPhase:'reveal',questionIndex:0})).phase,'ranking');
  const podium = await api('POST',base+'/advance',{fromPhase:'ranking',questionIndex:0});
  assert.equal(podium.phase,'podium');
  assert.equal(podium.results[0].correctCount,1);
  assert.equal(podium.results[0].answeredCount,2);
  assert.deepEqual((await api('GET',base,{},employee,ana.token)).results,[]);
  const history = await api('GET','sessions');
  assert.equal(history.sessions[0].phase,'podium');
  assert.ok(history.sessions[0].finishedAt);
});

test('el plazo y la caducidad usan el reloj del servidor', async () => {
  const {api,setup,store} = fixture();
  const {base,id} = await setup([question,{...question,text:'¿Qué color es el principal?'}]);
  const p = await api('POST',base+'/join',{name:'Esther'},employee);
  const first = await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  await store.update('game',{},state => {state.sessions.find(s=>s.id===id).deadline=Date.now()-1;});
  assert.equal((await api('GET',base,{},employee,p.token)).phase,'reveal');
  await assert.rejects(api('POST',base+'/answer',{questionId:first.question.id,optionIndex:0},employee,p.token),{status:409});
  await api('POST',base+'/advance',{fromPhase:'reveal',questionIndex:0});
  const next=await api('POST',base+'/advance',{fromPhase:'ranking',questionIndex:0});
  assert.equal(next.questionIndex,1);
  assert.notEqual(next.question.id,first.question.id);
  assert.ok(next.deadline>next.serverTime);
  await assert.rejects(api('POST',base+'/answer',{questionId:first.question.id,optionIndex:0},employee,p.token),{status:409});

  await store.update('game',{},state=>{state.sessions.find(s=>s.id===id).createdAt=Date.now()-13*3600000;});
  assert.equal((await api('GET',base+'/public',{},employee)).canJoin,false);
  assert.equal((await api('GET',base)).phase,'podium');
});

test('autoría, admisión y reconexión distinguen anfitrión, jugador e invitado', async () => {
  const {api,setup}=fixture();
  const {base}=await setup();
  await assert.rejects(api('GET','quizzes',{},null),{status:401});
  await assert.rejects(api('GET','quizzes',{},{id:'empleada',role:'employee'}),{status:403});
  await assert.rejects(api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1}),{status:409});
  await assert.rejects(api('POST',base+'/finish',{},{id:'otro',role:'admin'}),{status:404});
  await assert.rejects(api('GET',base,{},null),{status:401});
  const me=await api('POST',base+'/join',{name:'Celia'},employee);
  const join=await api('POST',base+'/join',{},employee,me.token);
  assert.equal(join.playerId,me.playerId);
  assert.deepEqual(join,me);
  assert.deepEqual(await api('POST',base+'/join',{},employee),me);
  assert.equal((await api('GET',base)).playerCount,1);
  assert.equal((await api('GET',base)).players[0].secret,undefined);
  await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  await assert.rejects(api('POST',base+'/join',{name:'Sonia'},colleague),{status:409});
  assert.equal((await api('GET',base,{},employee,me.token)).me.name,employee.name);
  assert.equal((await api('GET','sessions',{},{id:'otro',role:'admin'})).sessions.length,0);
});

test('el editor comprueba alternativas, tiempo y unicidad sin alterar la sala abierta', async () => {
  const {api,setup}=fixture();
  const {quiz,id,base}=await setup();
  for (const bad of [
    {...question,options:['Azul','azul']},
    {...question,options:['Azul']},
    {...question,correctIndex:3},
    {...question,seconds:1}
  ]) {
    await assert.rejects(api('PUT','quizzes/'+quiz.id,{title:'Prueba',questions:[bad]}),{status:400});
  }
  await assert.rejects(api('POST','quizzes',{title:'Duplicada',questions:[{...question,id:'repe'},{...question,id:'repe'}]}),{status:400});
  await api('DELETE','quizzes/'+quiz.id);
  assert.equal((await api('GET',base+'/public',{},employee)).id,id);
  await assert.rejects(api('POST','sessions',{quizId:quiz.id}),{status:404});
});

test('el expediente vincula la cuenta en el servidor y permite recuperar exactamente la misma plaza', async () => {
  const account = {id:'persona-cuenta-13',role:'employee',name:'Celia'};
  const other = {id:'persona-cuenta-27',role:'employee',name:'Celia'};
  const {api,setup} = fixture([account, other, colleague]);
  const {base,id} = await setup();
  const original = await api('POST',base+'/join',{name:'Equipo 1'},account);
  const second = await api('POST',base+'/join',{name:'Celia',employeeId:other.id,accountId:other.id},colleague);
  const playing = await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  assert.deepEqual(await api('GET','mine',{},account),{sessions:[]});
  const recovered = await api('POST',base+'/join',{},account);
  assert.equal(recovered.playerId,original.playerId);
  assert.equal(recovered.token,original.token);
  await assert.rejects(api('GET',base,{},other,recovered.token),{status:401});
  const view = await api('GET',base,{},account,recovered.token);
  assert.equal(view.playerCount,2);
  assert.ok(!JSON.stringify(view).includes(account.id));
  await api('POST',base+'/answer',{questionId:playing.question.id,optionIndex:0},account,recovered.token);
  await api('POST',base+'/answer',{questionId:playing.question.id,optionIndex:1},colleague,second.token);
  const podium = await api('POST',base+'/finish');
  assert.ok(!JSON.stringify(podium).includes(account.id));
  const {sessions} = await api('GET','mine',{},account);
  assert.equal(sessions.length,1);
  assert.equal(sessions[0].id,id);
  assert.equal(sessions[0].rank,1);
  assert.equal(sessions[0].playerCount,2);
  assert.equal(sessions[0].correctCount,1);
  assert.equal(sessions[0].questionCount,1);
  assert.ok(sessions[0].score>=500);
  assert.ok(!JSON.stringify(sessions).includes(account.id));
  assert.deepEqual(await api('GET','mine',{},other),{sessions:[]});
  await assert.rejects(api('GET','mine',{},null,second.token),{status:401});
  await assert.rejects(api('GET','mine',{},host),{status:403});
});

test('el juego exige la misma sesión válida antes de leer salas, rutas o cuerpos', async () => {
  const {api,setup} = fixture();
  const {base} = await setup();
  const seat = await api('POST',base+'/join',{name:'Equipo azul'},employee);
  const routes = [
    ['GET','invitations'], ['GET','quizzes'], ['POST','quizzes'], ['PUT','quizzes/uno'], ['DELETE','quizzes/uno'],
    ['GET','sessions'], ['POST','sessions'], ['GET',base+'/public'], ['GET','sessions/000000/public'],
    ['GET','sessions/no-es-id/public'], ['GET',base], ['POST',base+'/join'], ['POST',base+'/answer'],
    ['POST',base+'/advance'], ['POST',base+'/finish'], ['GET','mine'], ['GET','ruta-desconocida']
  ];
  for (const [method,path] of routes) {
    await assert.rejects(api(method,path,{},null,seat.token),{status:401,message:'Inicia sesión para acceder al concurso.'});
  }
  await assert.rejects(api('POST',base+'/answer',[],null),{status:401});
});

test('los localizadores antiguos conservan historial y plazas, sin transferirlas ni admitir nuevas altas', async () => {
  const {api,setup,store} = fixture();
  const {id} = await setup();
  const legacyId = '328164';
  const base = 'sessions/'+legacyId;
  const oldToken = 'a'.repeat(43);
  const secret = createHash('sha256').update(oldToken).digest('hex');
  await store.update('game',{},state => {
    const room = state.sessions.find(s => s.id === id);
    delete room.id;
    delete room.recipientIds;
    room.pin = legacyId;
    room.players = [
      {id:'plaza-anonima',name:employee.name,secret},
      {id:'plaza-antigua',employeeId:colleague.id,name:colleague.name,secret}
    ];
  });
  const prompt = await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  await assert.rejects(api('GET',base,{},employee,oldToken),{status:404});
  await assert.rejects(api('POST',base+'/join',{},employee),{status:404});
  await assert.rejects(api('POST',base+'/answer',{questionId:prompt.question.id,optionIndex:0},employee,oldToken),{status:404});
  const restored = await api('POST',base+'/join',{},colleague);
  assert.equal(restored.playerId,'plaza-antigua');
  assert.notEqual(restored.token,oldToken);
  await api('POST',base+'/answer',{questionId:prompt.question.id,optionIndex:0},colleague,restored.token);
  const result = await api('POST',base+'/finish');
  assert.equal(result.ranking.length,2);
  assert.equal((await api('GET','mine',{},employee)).sessions.length,0);
  assert.equal((await api('GET','mine',{},colleague)).sessions[0].id,legacyId);
});

test('crear una partida invita una vez a cada empleado activo de ese momento', async () => {
  const inactive = {id:'inactivo', name:'Inactivo', role:'employee', active:false};
  const newer = {id:'alta-posterior', name:'Alta posterior', role:'employee'};
  const {api,store} = fixture([employee, colleague, inactive]);
  const request = {quizId:'en-el-mostrador',requestId:randomUUID()};
  const [first,retry] = await Promise.all([api('POST','sessions',request),api('POST','sessions',request)]);
  assert.deepEqual(first,retry);
  assert.equal(first.invitedCount,2);
  assert.equal(Object.hasOwn(first,'pin'),false);
  const {id} = first;
  const base='sessions/'+id;
  await store.update('training',{},state=>{state.people.push({...newer,active:true});});
  const inbox = actor => api('GET','invitations',{},actor);
  for (const actor of [inactive,newer]) {
    assert.deepEqual(await inbox(actor),{invitations:[]});
    await assert.rejects(api('POST',base+'/join',{},actor),{status:404});
  }
  await assert.rejects(inbox(host),{status:403});
  await assert.rejects(api('POST',base+'/join',{},host),{status:403});
  const waiting=(await inbox(employee)).invitations;
  assert.equal(waiting.length,1);
  assert.equal(waiting[0].sessionId,id);
  assert.equal(waiting[0].canJoin,true);
  assert.equal(waiting[0].joined,false);
  assert.equal(waiting[0].phase,'lobby');
  assert.equal(waiting[0].questionCount,4);
  assert.equal(JSON.stringify(waiting).includes(colleague.id),false);
  const second=await api('POST','sessions',{quizId:'conoce-te-quiero',requestId:randomUUID()});
  assert.equal(second.invitedCount,3);
  assert.equal((await inbox(newer)).invitations[0].sessionId,second.id);
  await api('POST','sessions/'+second.id+'/finish');
  const seats=await Promise.all([api('POST',base+'/join',{},employee),api('POST',base+'/join',{},employee)]);
  assert.deepEqual(seats[0],seats[1]);
  assert.equal((await api('GET',base)).playerCount,1);
  assert.equal((await inbox(employee)).invitations[0].joined,true);
  await api('POST',base+'/advance',{fromPhase:'lobby',questionIndex:-1});
  assert.equal((await inbox(employee)).invitations[0].canJoin,true);
  assert.equal((await inbox(colleague)).invitations[0].canJoin,false);
  await assert.rejects(api('POST',base+'/join',{},colleague),{status:409});
  await api('POST',base+'/finish');
  assert.deepEqual(await inbox(employee),{invitations:[]});
});

test('los homónimos reciben plazas distintas ligadas a la cuenta, independientemente del alias enviado',async () => {
  const other={id:'ana-dos',name:employee.name,role:'employee'};
  const {api,setup}=fixture([employee,other]);
  const {base}=await setup();
  const first=await api('POST',base+'/join',{name:'Nombre enviado'},employee);
  const second=await api('POST',base+'/join',{name:'Nombre enviado'},other);
  assert.notEqual(first.token,second.token);
  const snap=await api('GET',base);
  assert.deepEqual(snap.players.map(p=>p.name),['Ana','Ana (2)']);
  assert.deepEqual(snap.players.map(p=>p.id),[first.playerId,second.playerId]);
});
