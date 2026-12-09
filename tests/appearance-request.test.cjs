'use strict';

const {actorRpc}=require('./helpers/actor-rpc.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');
const {createStore} = require('../server/supabase-store.cjs');
const {handleAuth} = require('../server/auth.cjs');
const {appearanceRequest} = require('../server/appearance-request.cjs');
const {defaultPreferences} = require('../server/appearance-options.cjs');

const origin = 'http://127.0.0.1:3100';
const cover = "data:image/jpeg;base64,/9j/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCAAIABgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCFAWkEAB//2Q==";

// Keep the real encoder, revision checks and authenticated requests with no external database.
async function setup() {
  process.env.TQ_DEMO='1';
  process.env.TQ_DEMO_DATA='prototipo';
  const sections=new Map(), calls=[], key=row=>JSON.stringify([row.kind,row.id,row.parent]);
  const store=createStore(async(name,params)=>{
    const saved=sections.get(params.p_section);
    if (name==='tq_actor') return actorRpc(sections,params);
    if (name==='tq_read') {
      const state=structuredClone(saved ?? null);
      if (state && params.p_room!==null) state.rows=state.rows.filter(row=>row.kind==='header' || row.parent===params.p_room);
      calls.push({name,section:params.p_section,kinds:state?.rows.map(r=>r.kind) ?? []});
      return state;
    }
    assert.equal(name,'tq_commit');
    calls.push({name,section:params.p_section,kinds:params.p_changes.map(r=>r.kind)});
    if (params.p_revision!==(saved?.revision ?? 0)) return false;
    const rows=new Map((saved?.rows || []).map(row=>[key(row),row]));
    for (const row of params.p_removed) rows.delete(key(row));
    for (const row of params.p_changes) rows.set(key(row),structuredClone(row));
    sections.set(params.p_section,{rows:[...rows.values()],revision:params.p_revision+1,votes:0});
    return true;
  },()=> 'test');
  async function login(profile) {
    const result=await handleAuth({method:'POST',parts:['demo'],body:{profile},request:{remoteAddress:'127.0.0.1',headers:new Headers()},store});
    return result.cookie.split(';')[0];
  }
  async function call(cookie,body,source=origin,query='') {
    const response=await appearanceRequest(new Request(origin+'/campus/cuenta/apariencia/api'+query,{
      method:body===undefined?'GET':'PUT',
      headers:{'content-type':'application/json',origin:source,'x-tq-peer-address':'127.0.0.1',cookie},
      body:body===undefined?undefined:JSON.stringify(body)
    }),store);
    assert.match(response.headers.get('cache-control'),/no-store/);
    return {status:response.status,...await response.json()};
  }
  return {login,call,store,calls,sections,celia:await login('celia'),marta:await login('marta')};
}

test('la apariencia y la portada viajan con la cuenta del alumno, se reintentan y se restauran juntas',async()=>{
  const {call,login,celia,marta}=await setup();
  const defaults=defaultPreferences(), initial=await call(celia);
  assert.deepEqual(initial.preferences,defaults);
  assert.equal(initial.version,0);
  assert.equal(initial.customCover,null);
  assert.equal((await call('')).status,401);
  assert.equal((await call(await login('admin'))).status,403);
  const prefs={...defaults, theme:'dark', accent:'emerald', cover:'custom', coverPosition:20,
    textSize:'larger', spacing:'spacious', reduceMotion:true, homeOrder:[...defaults.homeOrder].reverse(),
    shortcuts:[{type:'procedure',id:initial.procedures[0].id},{type:'section',id:'directo'}],
    featuredBadges:['Ojo de joyera','Embajadora'],favoriteBadge:'Ojo de joyera'};
  const command={accountId:'celia',expectedVersion:0,preferences:prefs,customCover:cover};
  assert.equal((await call(celia,command,'https://otra.example')).status,403);
  assert.equal((await call(marta,command)).status,403);
  const saved=await call(celia,command);
  assert.equal(saved.status,200);
  assert.equal(saved.version,1);
  assert.deepEqual(saved.preferences,prefs);
  assert.equal(saved.customCover,cover);
  assert.deepEqual(await call(celia,command),saved);
  assert.deepEqual(await call(await login('celia')),saved);
  assert.deepEqual((await call(marta)).preferences,defaults);
  assert.equal((await call(marta)).customCover,null);

  const change={accountId:'celia',expectedVersion:1,preferences:{...prefs,coverPosition:75}};
  const concurrent=await Promise.all([call(celia,change),call(celia,{...change,preferences:{...prefs,coverPosition:45}})]);
  assert.deepEqual(concurrent.map(response=>response.status).sort(),[200,409]);
  assert.equal((await call(celia)).customCover,cover);
  assert.equal((await call(celia,{accountId:'celia',expectedVersion:1,reset:true})).status,409);
  const reset={accountId:'celia',expectedVersion:2,reset:true};
  assert.equal((await call(celia,reset)).version,3);
  assert.equal((await call(celia,reset)).version,3);
  const final=await call(celia);
  assert.equal(final.customCover,null);
  assert.deepEqual(final.preferences,defaults);
});

test('solo admite bloques, atajos publicados, fotos e insignias válidos y retira referencias caducadas',async()=>{
  const {call,celia,store}=await setup();
  const initial=await call(celia), prefs=initial.preferences, procedure=initial.procedures[0].id;
  const save=(patch,extra={})=>call(celia,{accountId:'celia',expectedVersion:0,preferences:{...prefs,...patch},...extra});
  const shortcut={type:'procedure',id:procedure};
  for (const patch of [
    {theme:'neon'},{coverPosition:101},{reduceMotion:'yes'},{textSize:'9999px'},
    {homeOrder:prefs.homeOrder.slice(1)},{homeOrder:Array(6).fill('counter')},{cover:'custom'},
    {shortcuts:[shortcut,shortcut]},{shortcuts:[{type:'section',id:'https://otro.example'}]},
    {shortcuts:[{type:'procedure',id:'privado'}]},{shortcuts:['a','b','c','d']},
    {featuredBadges:['No obtenida']},{favoriteBadge:'No obtenida'}
  ]) assert.equal((await save(patch)).status,400);
  assert.equal((await save({cover:'custom'},{customCover:'data:image/svg+xml;base64,QQ=='})).status,400);
  assert.equal((await save({cover:'custom'},{customCover:'x'.repeat(730000)})).status,413);
  assert.equal((await call(celia)).version,0);
  assert.equal((await save({featuredBadges:['Ojo de joyera'],favoriteBadge:'Ojo de joyera',shortcuts:[shortcut]})).status,200);
  await store.update('counter-procedures',null,state=>{state.procedures.find(p=>p.id===procedure).status='archived';});
  await store.update('training',null,state=>{state.people.find(p=>p.id==='celia').career.awards=[];});
  const hidden=await call(celia);
  assert.deepEqual(hidden.procedures,[]);
  assert.deepEqual(hidden.preferences.shortcuts,[]);
  assert.deepEqual(hidden.preferences.featuredBadges,[]);
  assert.equal(hidden.preferences.favoriteBadge,null);
});

test('el juego lee solo las preferencias visuales y las recargas con portada conocida omiten la foto',async()=>{
  const {call,celia,store,calls,sections}=await setup();
  const preferences={...defaultPreferences(),cover:'custom',accent:'gold',featuredBadges:['Ojo de joyera']};
  const command={accountId:'celia',expectedVersion:0,preferences,customCover:cover};
  assert.equal((await call(celia,command)).version,1);
  calls.length=0;
  const section='student-appearance:celia';
  const light=await call(celia,undefined,origin,'?display=1');
  assert.deepEqual(light,{status:200,accountId:'celia',version:1,
    preferences:{theme:'light',accent:'gold',textSize:'normal',spacing:'comfortable',reduceMotion:false}});
  assert.deepEqual(calls.filter(c=>c.section===section).map(c=>c.kinds),[['header']]);
  assert.ok(calls.every(c=>c.section!=='counter-procedures'));
  calls.length=0;
  const cached=await call(celia,undefined,origin,'?knownCover=1');
  assert.deepEqual(cached.preferences,preferences);
  assert.ok(!Object.hasOwn(cached,'customCover'));
  assert.deepEqual(calls.filter(c=>c.section===section).map(c=>c.kinds),[['header']]);
  assert.equal((await call(celia,undefined,origin,'?knownCover=0')).customCover,cover);
  calls.length=0;
  assert.equal((await call(celia,{accountId:'celia',expectedVersion:1,preferences:{...preferences,accent:'tq'}})).version,2);
  assert.deepEqual(calls.filter(c=>c.name==='tq_commit' && c.section===section).map(c=>c.kinds),[['header']]);
  // An early local build kept the JPEG in the header. Its next save migrates it atomically.
  const stored=sections.get(section), header=stored.rows.find(row=>row.kind==='header');
  header.payload.customCover=cover;
  stored.rows=[header];
  assert.equal((await call(celia)).customCover,cover);
  assert.equal((await call(celia,{accountId:'celia',expectedVersion:2,preferences})).customCover,cover);
  assert.ok(sections.get(section).rows.some(row=>row.kind==='appearanceCover'));
  await store.update('training',null,state=>{state.people.find(p=>p.id==='celia').active=false;});
  assert.equal((await call(celia,undefined,origin,'?display=1')).status,401);
});

test('la cabecera y el inicio consultan solo los datos de apariencia que muestran',async()=>{
  const {call,login,celia,marta,calls,store}=await setup();
  const section='student-appearance:celia', defaults=defaultPreferences();
  const read=(view,known='')=>call(celia,undefined,origin,'?view='+view+known);
  for (const view of ['home','header']) {
    calls.length=0;
    assert.equal((await read(view)).status,200);
    assert.deepEqual(calls.map(c=>c.section),[section]);
  }
  const editor=await call(celia), shortcut={type:'procedure',id:editor.procedures[0].id};
  const prefs={...defaults,shortcuts:[shortcut],featuredBadges:['Ojo de joyera'],favoriteBadge:'Ojo de joyera',cover:'custom',coverPosition:37};
  assert.equal((await call(celia,{accountId:'celia',expectedVersion:0,preferences:prefs,customCover:cover})).status,200);
  calls.length=0;
  const header=await read('header');
  assert.equal(header.preferences.favoriteBadge,prefs.favoriteBadge);
  assert.equal(header.preferences.cover,'custom');
  assert.equal(header.preferences.coverPosition,37);
  assert.ok(!Object.hasOwn(header,'customCover') && !Object.hasOwn(header,'procedures'));
  assert.deepEqual(calls.map(c=>c.section),[section,'training']);
  assert.deepEqual(calls[0].kinds,['header']);
  const home=await read('home');
  assert.deepEqual(home.preferences,prefs);
  assert.deepEqual(home.procedures,[editor.procedures[0]]);
  assert.equal(home.customCover,cover);
  calls.length=0;
  assert.ok(!Object.hasOwn(await read('home','&knownCover=1'),'customCover'));
  assert.deepEqual(calls.filter(c=>c.section===section).map(c=>c.kinds),[['header']]);
  await store.update('training',null,state=>{state.people.find(p=>p.id==='celia').career.awards=[];});
  await store.update('counter-procedures',null,state=>{state.procedures.find(p=>p.id===shortcut.id).status='archived';});
  assert.equal((await read('header')).preferences.favoriteBadge,null);
  const retired=await read('home');
  assert.deepEqual(retired.preferences.featuredBadges,[]);
  assert.deepEqual(retired.preferences.shortcuts,[]);
  assert.deepEqual((await call(marta,undefined,origin,'?view=home')).preferences,defaults);
  assert.equal((await call(await login('admin'),undefined,origin,'?view=header')).status,403);
  await store.update('training',null,state=>{state.people.find(p=>p.id==='celia').active=false;});
  assert.equal((await read('home')).status,401);
});
