const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {randomUUID}=require('node:crypto');

test('Nest protege la invitación y el voto incluso con token conservado al cerrar la sesión',async t=>{
  process.env.TQ_DEMO='0';
  delete process.env.DATABASE_URL;
  process.env.TQ_DB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'tq-juego-http-')),'partida.sqlite');
  const {randomBytes}=require('node:crypto');
  const password=randomBytes(24).toString('hex');
  process.env.TQ_ADMIN_EMAIL='equipo@example.test';process.env.TQ_ADMIN_PASSWORD=password;
  const {createBackend}=require('../server/backend.cjs');
  const app=await createBackend();
  const server=http.createServer(app.handler);
  const socketPath=process.platform==='win32'
    ? '\\\\.\\pipe\\tq-game-'+randomUUID()
    : path.join(os.tmpdir(),'tq-game-'+randomUUID()+'.sock');
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socketPath,resolve);});
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await app.close();});
  function send(route,method,headers,body){
    return new Promise((resolve,reject)=>{
      const req=http.request({socketPath,path:'/api/'+route,method,headers:{host:'localhost',...headers}},res=>{
        let text='';res.setEncoding('utf8');res.on('data',chunk=>{text+=chunk;});
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,json:()=>JSON.parse(text)}));
        res.on('error',reject);
      });
      req.on('error',reject);req.end(body);
    });
  }
  async function request(route,method='GET',body,cookie='',token=''){
    const headers={};
    if(body!==undefined)headers['Content-Type']='application/json';
    if(cookie)headers.cookie=cookie;
    if(token)headers['x-player-token']=token;
    return send(route,method,headers,body===undefined?undefined:JSON.stringify(body));
  }
  async function login(profile){
    const email=profile==='admin'?process.env.TQ_ADMIN_EMAIL:profile+'@example.test';
    const response=await request('auth/login','POST',{email,password});
    assert.equal(response.status,200);
    return response.headers['set-cookie'][0].split(';')[0];
  }
  const host=await login('admin');
  for(const name of ['celia','marta']){
    const employee={email:name+'@example.test',name,position:'Embajadora',department:'Tiendas',center:'Centro'};
    const added=await request('training/people','POST',employee,host);
    assert.equal(added.status,200,'Alta de participante: '+JSON.stringify(added.json()));
    const activated=await request('auth/provision','POST',{email:employee.email,password},host);
    assert.equal(activated.status,200);
  }
  const celia=await login('celia');
  const {quizzes}=await (await request('game/quizzes','GET',undefined,host)).json();
  const {id,invitedCount}=await (await request('game/sessions','POST',{quizId:quizzes[0].id},host)).json();
  const room='game/sessions/'+id;
  assert.equal(invitedCount,2);
  const inbox=await request('game/invitations','GET',undefined,celia);
  assert.equal(inbox.json().invitations[0].sessionId,id);
  assert.equal((await request('game/invitations')).status,401);
  const marta=await login('marta');
  assert.equal((await request('game/invitations','GET',undefined,marta)).json().invitations[0].sessionId,id);
  const {token}=await (await request(room+'/join','POST',{},celia)).json();
  assert.ok(token);
  const blank=await request(room+'/public');
  assert.equal(blank.status,401);
  const denial=await blank.json();
  assert.deepEqual(await (await request('game/sessions/000000/public')).json(),denial);
  const malformed=await send(room+'/join','POST',{'Content-Type':'application/json'},'{');
  assert.equal(malformed.status,401);
  const unjoined=await request(room+'/public','GET',undefined,marta);
  assert.equal(unjoined.status,200);assert.equal(unjoined.json().joined,false);
  assert.equal((await request(room+'/public','GET',undefined,celia)).json().joined,true);
  assert.equal((await request(room,'GET',undefined,marta,token)).status,401);
  assert.equal((await request(room,'GET',undefined,celia,token)).status,200);
  const secondDevice=await login('celia');
  const otherDeviceSeat=(await request(room+'/join','POST',{},secondDevice)).json();
  assert.notEqual(otherDeviceSeat.token,token);
  assert.equal((await request(room,'GET',undefined,secondDevice,token)).status,401);
  assert.equal((await request(room,'GET',undefined,celia,token)).status,200);
  const playing=await (await request(room+'/advance','POST',{questionIndex:-1,fromPhase:'lobby'},host)).json();
  assert.equal(playing.phase,'question');
  assert.equal((await request('auth/logout','POST',{},celia)).status,200);
  const preserved={questionId:playing.question.id,optionIndex:0};
  const loggedOut=await request(room+'/answer','POST',preserved,celia,token);
  assert.equal(loggedOut.status,401);
  assert.deepEqual(await loggedOut.json(),denial);
  assert.equal((await request(room+'/answer','POST',preserved,marta,token)).status,401);
  const fresh=await login('celia');
  const rotated=await (await request(room+'/join','POST',{},fresh)).json();
  assert.ok(rotated.token);
  assert.notEqual(rotated.token,token);
  assert.equal((await request(room+'/answer','POST',preserved,fresh,rotated.token)).status,200);
  const ownId=(await request('auth/me','GET',undefined,fresh)).json().user.id;
  assert.equal((await request('training/people/'+ownId,'PUT',{active:false},host)).status,200);
  assert.equal((await request('game/invitations','GET',undefined,fresh)).status,401);
  assert.equal((await request(room,'GET',undefined,secondDevice,otherDeviceSeat.token)).status,401);
});
