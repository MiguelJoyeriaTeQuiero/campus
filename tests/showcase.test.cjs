'use strict';

const {actorRpc}=require('./helpers/actor-rpc.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const sharp = require('sharp');
const {createStore} = require('../server/supabase-store.cjs');
const {handleAuth} = require('../server/auth.cjs');
const {showcaseRequest} = require('../server/showcase-request.cjs');
const {defaultComposition,emptyComposition,isMounted,canPublish,validPlacement} = require('../shared/showcase-catalog.cjs');

// A 32 × 32 gold swatch with transparent margins, like a cut-out product photo.
const jewelryPhoto='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAASElEQVRYhe2XuQ0AMAwCGY89GYTRnCFSJJauoEcy5lFjvYQgUE6QHSKcC0BAnKCIMLyhMSJhxSWMQhybQiIqWVlGYRv6v3V8AODr4i+ZdFn6AAAAAElFTkSuQmCC';

async function setup(t,demo=true) {
  const keep = ['TQ_DEMO','TQ_DEMO_DATA','TQ_ADMIN_EMAIL','TQ_ADMIN_PASSWORD','VERCEL'].map(k=>[k,process.env[k]]);
  t.after(()=>{for (const [k,v] of keep) {if (v===undefined) delete process.env[k]; else process.env[k]=v;}});
  delete process.env.VERCEL;
  process.env.TQ_DEMO=demo?'1':'0';
  process.env.TQ_DEMO_DATA='prototipo';
  process.env.TQ_ADMIN_EMAIL='personas@example.test';
  process.env.TQ_ADMIN_PASSWORD='Prueba-local-sin-red';
  const sections=new Map(),reads=[];
  const key=r=>JSON.stringify([r.kind,r.parent,r.id]);
  // The actual adapter performs the row conversion, partition selection and retry.
  const db=createStore(async(name,p)=>{
    const saved=sections.get(p.p_section);
    if (name==='tq_actor') return actorRpc(sections,p);
    if (name==='tq_read') {
      if (!saved) return null;
      const state=structuredClone(saved);
      if (p.p_room!==null) state.rows=state.rows.filter(r=>r.kind==='header' || r.parent===p.p_room);
      if (p.p_section==='five-second-showcase') reads.push(state.rows.filter(r=>r.kind!=='header').map(r=>r.parent));
      return state;
    }
    assert.equal(name,'tq_commit');
    if (p.p_revision!==(saved?.revision ?? 0)) return false;
    const rows=new Map((saved?.rows ?? []).map(r=>[key(r),r]));
    for (const r of p.p_removed) rows.delete(key(r));
    for (const r of p.p_changes) rows.set(key(r),structuredClone(r));
    assert.ok([...rows.values()].some(r=>r.kind==='header'));
    sections.set(p.p_section,{revision:p.p_revision+(p.p_removed.length+p.p_changes.length>0?1:0),votes:0,rows:[...rows.values()]});
    return true;
  },()=> 'isolated');
  const request={remoteAddress:'127.0.0.1',headers:new Headers()};
  const cookies=new Map();
  for (const profile of demo?['celia','marta','admin','sara']:['admin']) {
    const body=demo?{profile}:{email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD};
    const auth=await handleAuth({method:'POST',parts:[demo?'demo':'login'],body,request,store:db});
    cookies.set(profile,auth.cookie.split(';')[0]);
  }
  const origin='http://127.0.0.1:3100';
  let now=Date.parse('2026-12-03T10:00:00Z');
  const tick=ms=>{now+=ms;};
  function send(profile,method,body,query='',from=origin) {
    return showcaseRequest(new Request(origin+'/campus/escaparate/api'+query,{
      method,headers:{'content-type':'application/json',origin:from,cookie:cookies.get(profile) || '','x-tq-peer-address':'127.0.0.1'},
      body:body===undefined?undefined:JSON.stringify({accountId:profile,...body})
    }),db,()=>now);
  }
  async function call(profile,method='GET',body,id,from=origin) {
    const response=await send(profile,method,body,id===undefined?'':'?id='+encodeURIComponent(id),from);
    return {status:response.status,...await response.json()};
  }
  async function upload(who,fields) {
    const response=await send(who,'POST',{action:'upload',standId:'alianza',label:'Alianza de oro',image:jewelryPhoto,...fields},'?upload=1');
    return {status:response.status,...await response.json()};
  }
  const image=(who,id)=>send(who,'GET',undefined,'?image='+encodeURIComponent(id));
  const save=(who='celia',expectedVersion=0,composition=defaultComposition)=>call(who,'PUT',{expectedVersion,composition});
  const publish=(who='celia',expectedVersion=1,requestId=randomUUID())=>call(who,'POST',{action:'publish',expectedVersion,requestId});
  const start=(who,id,restart=false)=>call(who,'POST',{action:'start',id,restart});
  const answer=(who,id,pieceId)=>call(who,'POST',{action:'answer',id,pieceId});
  return {call,save,publish,start,answer,tick,reads,upload,image};
}

test('borradores privados, posiciones válidas, concurrencia y publicaciones inmutables',async t=>{
  const {call,save,publish,reads}=await setup(t);
  assert.equal((await call('')).status,401);
  assert.equal((await call('celia','PUT',{accountId:'marta'})).status,403);
  assert.equal((await call('celia','POST',{},undefined,'https://otro.example')).status,403);
  const initial=await call('celia');
  assert.equal(initial.draft,null);
  assert.deepEqual(initial.mine,[]);
  assert.deepEqual(initial.available.map(p=>p.id),['demo-taller']);
  assert.equal((await call('celia','GET',undefined,'desconocido')).status,404);
  assert.equal((await publish()).status,409);
  const duplicate=defaultComposition.pieces.map(()=>defaultComposition.pieces[0]);
  const illegal=defaultComposition.pieces.map((p,i)=>i===0?{...p,x:-.1}:p);
  const malformed=defaultComposition.pieces.map((p,i)=>i===1?{...p,x:{toString:null}}:p);
  for (const composition of [null,{...defaultComposition,leadId:'otro'},...[duplicate,illegal,malformed].map(pieces=>({...defaultComposition,pieces}))]) {
    assert.equal((await save('celia',0,composition)).status,400);
  }
  assert.equal((await save()).draft.version,1);
  assert.equal((await save('celia',0,{...defaultComposition,pieces:[...defaultComposition.pieces].reverse()})).draft.version,1);
  const requestId=randomUUID();
  const [first,again]=await Promise.all([publish('celia',1,requestId),publish('celia',1,requestId)]);
  assert.equal(first.status,200);assert.equal(first.id,again.id);
  const race=await Promise.all(['alianza','pulsera'].map(leadId=>save('celia',1,{...defaultComposition,leadId})));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  assert.equal((await publish('celia',2,requestId)).status,409);
  const second=await publish('celia',2);
  assert.notEqual(first.id,second.id);
  assert.deepEqual((await call('celia','GET',undefined,first.id)).item.composition,defaultComposition);
  assert.equal((await publish('celia',1,requestId)).id,first.id);
  assert.equal((await call('celia')).mine.length,2);
  reads.length=0;
  const outsider=await call('marta');
  assert.equal(outsider.draft,null);assert.deepEqual(outsider.mine,[]);
  assert.equal(JSON.stringify(outsider).includes('"leadId"'),false);
  assert.deepEqual(reads.flat(),[]);
  assert.equal((await call('admin','GET',undefined,first.id)).state,'ready');
});

test('observación ciega, recuperación única y primera respuesta contabilizada una sola vez',async t=>{
  const {call,save,publish,start,answer,tick}=await setup(t);
  await save('admin');const {id}=await publish('admin');
  assert.equal((await call('admin')).mine[0].stats.total,0);
  assert.equal((await start('admin',id)).status,403);
  assert.equal((await answer('admin',id,'colgante')).status,403);
  assert.equal((await answer('marta',id,'aros')).status,409);
  const ready=await call('marta','GET',undefined,id);
  assert.equal(ready.state,'ready');
  assert.doesNotMatch(JSON.stringify(ready),/"leadId"|"pieces"|"stats"/);
  const session=await start('marta',id);
  assert.equal(session.remainingMs,5000);assert.ok(validPlacement(session.pieces));
  assert.doesNotMatch(JSON.stringify(session),/"leadId"|"stats"/);
  tick(2400);
  assert.equal((await start('marta',id)).remainingMs,2600);
  assert.equal((await call('marta','GET',undefined,id)).pieces,undefined);
  assert.equal((await answer('marta',id,'colgante')).status,409);
  tick(2600);
  assert.equal((await start('marta',id)).state,'recall');
  const restart=await start('marta',id,true);
  assert.equal(restart.remainingMs,5000);assert.equal(restart.canRestart,false);
  tick(2900);
  assert.equal((await start('marta',id,true)).remainingMs,2100);
  await start('sara',id);await start('celia',id);
  tick(5000);
  assert.equal((await start('marta',id,true)).state,'recall');
  assert.equal((await answer('marta',id,undefined)).status,400);
  assert.equal((await answer('marta',id,'otro')).status,400);
  const answers=await Promise.all([answer('marta',id,'colgante'),answer('marta',id,'colgante'),answer('sara',id,null),answer('celia',id,'alianza')]);
  assert.ok(answers.every(a=>a.status===200 && a.state==='answered'));
  assert.deepEqual(answers[0].result,{pieceId:'colgante',leadId:'colgante',matched:true});
  assert.deepEqual(answers[2].result,{pieceId:null,leadId:'colgante',matched:false});
  assert.equal((await answer('sara',id,'pulsera')).status,409);
  assert.deepEqual((await call('sara','GET',undefined,id)).result,answers[2].result);
  assert.equal((await start('marta',id,true)).state,'answered');
  const totals=(await call('admin')).mine[0].stats;
  assert.deepEqual(totals,{total:3,matches:1,none:1,counts:{colgante:1,aros:0,alianza:1,pulsera:0}});
  const ownList=(await call('marta')).available.find(p=>p.id===id);
  assert.equal(ownList.answered,true);assert.equal(ownList.stats,undefined);
});

test('expositores vacíos, montaje parcial y elección de joyas tras los cinco segundos',async t=>{
  const {call,save,publish,start,answer,tick}=await setup(t);
  assert.ok(validPlacement(emptyComposition.pieces));
  assert.equal(emptyComposition.pieces.some(isMounted),false);
  assert.equal(canPublish(emptyComposition),false);
  const empty=await save('celia',0,emptyComposition);
  assert.deepEqual(empty.draft,{version:1,composition:emptyComposition});
  assert.equal((await publish('celia',1)).status,400);
  const staged={leadId:null,pieces:emptyComposition.pieces.map(p=>p.id==='colgante'?{...p,y:.81}:
    {...p,mounted:['alianza','pulsera'].includes(p.id)})};
  assert.equal((await save('celia',1,staged)).draft.version,2);
  assert.equal((await publish('celia',2)).status,400);
  assert.equal((await save('celia',2,{...staged,leadId:'colgante'})).status,400);
  const malformed=staged.pieces.map(p=>p.id==='aros'?{...p,mounted:1}:p);
  assert.equal((await save('celia',2,{...staged,pieces:malformed})).status,400);
  const overlap=staged.pieces.map(p=>p.id==='aros'?{...p,x:.4,y:.81}:p);
  assert.equal((await save('celia',2,{...staged,pieces:overlap})).status,400);
  const complete={...staged,leadId:'alianza'};
  assert.ok(canPublish(complete));
  assert.deepEqual((await save('celia',2,complete)).draft,{version:3,composition:complete});
  assert.deepEqual((await call('celia')).draft.composition,complete);
  const {id}=await publish('celia',3);
  assert.ok(id);
  assert.equal((await call('marta','GET',undefined,id)).choiceIds,undefined);
  const trial=await start('marta',id);
  assert.deepEqual(trial.pieces,complete.pieces);
  assert.deepEqual(trial.choiceIds,['alianza','pulsera']);
  assert.doesNotMatch(JSON.stringify(trial),/"leadId"|"stats"/);
  tick(5000);
  const recall=await call('marta','GET',undefined,id);
  assert.equal(recall.state,'recall');
  assert.deepEqual(recall.choiceIds,trial.choiceIds);
  assert.equal(recall.pieces,undefined);
  assert.equal((await answer('marta',id,'colgante')).status,400);
  assert.equal((await answer('marta',id,'alianza')).result.matched,true);
  assert.equal((await save('celia',3,emptyComposition)).draft.version,4);
  assert.deepEqual((await call('celia','GET',undefined,id)).item.composition,complete);
});

test('los montajes anteriores se recuperan con las cuatro joyas y conservan la versión',async t=>{
  const {save,publish,start}=await setup(t);
  const first=await save();
  assert.ok(first.draft.composition.pieces.every(isMounted));
  const explicit={...defaultComposition,pieces:defaultComposition.pieces.map(p=>({...p,mounted:true}))};
  const retry=await save('celia',0,explicit);
  assert.deepEqual(retry.draft,first.draft);
  const {id}=await publish('celia',first.draft.version);
  const trial=await start('marta',id);
  assert.deepEqual(trial.choiceIds,defaultComposition.pieces.map(p=>p.id));
});

test('la vitrina de muestra se puede jugar a ciegas con un montaje diferente del editor',async t=>{
  const {start,answer,tick}=await setup(t);
  const trial=await start('celia','demo-taller');
  assert.ok(validPlacement(trial.pieces));
  assert.notDeepEqual(trial.pieces,defaultComposition.pieces);
  tick(5000);
  assert.equal((await answer('celia','demo-taller','aros')).result.matched,true);
});

test('la instalación de empresa comienza sin vitrinas de demostración',async t=>{
  const company=await setup(t,false);
  const overview=await company.call('admin');
  assert.equal(overview.status,200);assert.deepEqual(overview.available,[]);assert.deepEqual(overview.mine,[]);
  assert.equal((await company.call('admin','GET',undefined,'demo-taller')).status,404);
});

test('las joyas subidas desde Personas están en la bandeja del equipo y las del alumno son personales',async t=>{
  const {call,upload,image,reads}=await setup(t);
  const id=randomUUID();
  assert.equal((await upload('',{id})).status,401);
  assert.equal((await upload('celia',{id,accountId:'marta'})).status,403);
  const tooWide=await sharp({create:{width:1025,height:16,channels:4,background:'#c0a76c'}}).png().toBuffer();
  for (const fields of [{label:' '},{standId:'otro'},{image:'datos de prueba'},{image:'data:image/png;base64,bm8gZXMgdW5hIGltYWdlbg=='},
    {image:jewelryPhoto.replace('image/png','image/webp')},{image:'data:image/png;base64,'+tooWide.toString('base64')}]) {
    const invalid=await upload('celia',{id,...fields});
    assert.ok(invalid.status>=400 && invalid.status<500,JSON.stringify(invalid));
  }
  assert.deepEqual((await call('celia')).jewels,[]);
  const [first,retry]=await Promise.all([upload('admin',{id}),upload('admin',{id})]);
  assert.equal(first.status,200);assert.deepEqual(first.jewel,retry.jewel);
  assert.equal(first.jewel.id,id);assert.equal(first.jewel.scope,'shared');
  assert.equal(first.jewel.label,'Alianza de oro');assert.equal(first.jewel.standId,'alianza');
  assert.equal(first.jewel.src,'/campus/escaparate/api?image='+id);
  assert.equal((await upload('admin',{id,label:'Otro nombre'})).status,409);
  const ownId=randomUUID();
  const {jewel:own}=await upload('celia',{id:ownId,label:'Mi solitario',scope:'shared'});
  assert.equal(own.scope,'personal');
  reads.length=0;
  assert.deepEqual((await call('celia')).jewels.map(j=>j.id).sort(),[id,ownId].sort());
  assert.deepEqual((await call('marta')).jewels,[first.jewel]);
  assert.deepEqual((await call('admin')).jewels,[first.jewel]);
  assert.deepEqual(reads.flat(),[],'Los listados cargan metadatos sin descargar las fotos.');
  assert.equal((await image('',id)).status,401);
  assert.equal((await image('marta',ownId)).status,404);
  assert.equal((await image('celia',ownId)).status,200);
  const response=await image('marta',id);
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^image\//);
  const {data,info}=await sharp(Buffer.from(await response.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,32);assert.equal(info.height,32);
  assert.equal(data[3],0,'La foto conserva la transparencia.');
  assert.equal(data[4*(16*32+16)+3],255,'La joya permanece visible.');
});

test('cambiar de joya en el mismo expositor conserva cada publicación y su prueba de recuerdo',async t=>{
  const {call,save,publish,start,answer,tick,upload,image}=await setup(t);
  const {jewel:first}=await upload('celia',{id:randomUUID(),label:'Solitario Luna'});
  const {jewel:next}=await upload('admin',{id:randomUUID(),label:'Alianza Atlántico'});
  function montage(standId,jewel,occupied=true) {
    return {leadId:occupied?standId:null,pieces:emptyComposition.pieces.map(p=>p.id===standId?{...p,mounted:occupied,jewelId:jewel.id}:p)};
  }
  assert.equal((await save('celia',0,montage('aros',first))).status,400);
  assert.equal((await save('celia',0,montage('alianza',first,false))).status,400);
  assert.equal((await save('marta',0,montage('alianza',first))).status,400);
  const original=montage('alianza',first),replacement=montage('alianza',next);
  assert.deepEqual((await save('celia',0,original)).draft,{version:1,composition:original});
  assert.deepEqual((await call('celia')).draft.composition,original);
  const oldPost=await publish('celia',1);
  assert.equal(oldPost.status,200);
  assert.deepEqual((await save('celia',1,replacement)).draft,{version:2,composition:replacement});
  const newPost=await publish('celia',2);
  assert.notEqual(newPost.id,oldPost.id);
  const authorView=await call('celia','GET',undefined,oldPost.id);
  assert.deepEqual(authorView.item.composition,original);
  assert.deepEqual(authorView.jewels,[first]);
  assert.deepEqual((await call('celia','GET',undefined,newPost.id)).jewels,[next]);
  assert.equal((await call('marta')).jewels.some(j=>j.id===first.id),false);
  assert.equal((await save('marta',0,original)).status,400,'Publicar una foto personal permite verla en la vitrina, sin incorporarla a otras bandejas.');
  const ready=await call('marta','GET',undefined,oldPost.id);
  assert.equal(ready.state,'ready');assert.equal(JSON.stringify(ready).includes(first.id),false);
  const view=await start('marta',oldPost.id);
  assert.equal(view.state,'viewing');assert.deepEqual(view.pieces,original.pieces);
  assert.deepEqual(view.choiceIds,['alianza']);assert.deepEqual(view.jewels,[first]);
  assert.equal((await image('marta',first.id)).status,200);
  tick(5000);
  const recall=await call('marta','GET',undefined,oldPost.id);
  assert.equal(recall.state,'recall');assert.deepEqual(recall.jewels,[first]);
  assert.equal((await start('marta',oldPost.id,true)).state,'viewing');
  tick(5000);
  const voted=await answer('marta',oldPost.id,'alianza');
  assert.deepEqual(voted.result,{pieceId:'alianza',leadId:'alianza',matched:true});assert.deepEqual(voted.jewels,[first]);
  assert.deepEqual((await call('marta','GET',undefined,oldPost.id)).jewels,[first]);
  assert.equal((await call('celia','GET',undefined,oldPost.id)).item.stats.counts.alianza,1);
  assert.equal((await call('celia','GET',undefined,newPost.id)).item.stats.total,0);
});
