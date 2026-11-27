'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tq-auth-'));
process.env.TQ_DB_FILE=path.join(temp,'pruebas.sqlite');
process.env.TQ_DEMO='1';
delete process.env.DATABASE_URL;
const {store}=require('../server/store.cjs');
const {handleAuth,getActor}=require('../server/auth.cjs');
const req=(cookie='',ip='127.0.0.1')=>({remoteAddress:ip,headers:new Headers({cookie})});
const invoke=(action,body={},request=req(),method='POST')=>handleAuth({method,parts:[action],body,request,store});
test('una operación fallida revierte el estado, dos escrituras concurrentes conservan todos los cambios',async()=>{
  await assert.rejects(store.update('test',{total:0},state=>{state.total++;throw Error('rollback');}));
  assert.equal((await store.read('test',{total:0})).total,0);
  await Promise.all(Array.from({length:12},()=>store.update('test',{total:0},state=>state.total++)));
  assert.equal((await store.read('test',{})).total,12);
});
test('sesión demo local, identidad de empleado, gestión de credenciales y revocación',async()=>{
  await assert.rejects(invoke('demo',{profile:'admin'},req('','192.168.1.24')),e=>e.status===403);
  const admin=await invoke('demo',{profile:'admin'}), adminRequest=req(admin.cookie.split(';')[0]);
  assert.equal((await getActor(adminRequest,store)).role,'admin');
  const first=await invoke('demo',{profile:'celia'}), employeeRequest=req(first.cookie.split(';')[0]);
  assert.equal((await getActor(employeeRequest,store)).id,'celia');
  const details={email:'celia@tequiero.demo',password:'Prueba-de-personas-42!'};
  await assert.rejects(invoke('provision',details,employeeRequest),e=>e.status===403);
  await invoke('provision',details,adminRequest);
  assert.equal(await getActor(employeeRequest,store),null);
  await assert.rejects(invoke('login',{...details,password:'incorrecta'}),e=>e.status===401);
  const second=await invoke('login',details), restored=req(second.cookie.split(';')[0]);
  assert.equal((await getActor(restored,store)).email,details.email);
  await invoke('logout',{},restored);
  assert.equal(await getActor(restored,store),null);
});
test('en la demo por Wi-Fi se entra como empleado con contraseña habilitada y las sesiones de presentación son locales',async()=>{
  const oldLan=process.env.TQ_LAN;
  process.env.TQ_LAN='1';
  try {
    const ip='192.168.20.34';
    const remote=cookie=>req(cookie,ip);
    const cookieOf=result=>result.cookie.split(';')[0];
    const adminCookie=cookieOf(await invoke('demo',{profile:'admin'}));
    const demoEmployee=cookieOf(await invoke('demo',{profile:'marta'}));
    assert.equal((await invoke('me',{},remote(), 'GET')).data.demo,false);
    await assert.rejects(invoke('demo',{profile:'marta'},remote()),{status:403});
    await assert.rejects(invoke('demo',{profile:'admin'},remote()),{status:403});
    assert.equal(await getActor(remote(adminCookie),store),null);
    assert.equal(await getActor(remote(demoEmployee),store),null);
    const credentials={email:'marta@tequiero.demo',password:'Acceso-habilitado-para-Marta!'};
    await assert.rejects(invoke('login',credentials,remote()),{status:401});
    await invoke('provision',credentials,req(adminCookie));
    await assert.rejects(invoke('login',{...credentials,password:'Otra-contraseña!'},remote()),{status:401});
    const mobile=remote(cookieOf(await invoke('login',credentials,remote())));
    assert.equal((await invoke('me',{},mobile,'GET')).data.user.id,'marta');
    await assert.rejects(invoke('provision',{email:'sara@tequiero.demo',password:credentials.password},mobile),{status:403});
    process.env.TQ_LAN='0';
    assert.equal(await getActor(mobile,store),null);
    await assert.rejects(invoke('login',credentials,remote()),{status:403});
    process.env.TQ_LAN='1';
    await invoke('logout',{},mobile);
    assert.equal(await getActor(mobile,store),null);
  } finally {
    if(oldLan===undefined)delete process.env.TQ_LAN;else process.env.TQ_LAN=oldLan;
  }
});
test('empresa inicia sin acceso de muestra y con la contraseña que configuró su administrador',async()=>{
  process.env.TQ_DEMO='0';process.env.TQ_ADMIN_EMAIL='equipo@example.test';process.env.TQ_ADMIN_PASSWORD='Inicial-empresa-pruebas!';
  await assert.rejects(invoke('demo',{profile:'admin'}),e=>e.status===404);
  const {cookie}=await invoke('login',{email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD});
  assert.equal((await getActor(req(cookie.split(';')[0]),store)).role,'admin');
  assert.equal((await getActor(req(cookie.split(';')[0],'192.168.20.34'),store)).role,'admin');
});

