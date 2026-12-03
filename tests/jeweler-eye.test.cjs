'use strict';

const {actorRpc}=require('./helpers/actor-rpc.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createStore}=require('../server/supabase-store.cjs');
const {handleAuth}=require('../server/auth.cjs');
const {jewelerEyeRequest}=require('../server/jeweler-eye-request.cjs');

const origin='http://127.0.0.1:3100';
const endpoint=origin+'/campus/ojo-de-joyera/api';
const photo='data:image/jpeg;base64,/9j/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCAAIABgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCFAWkEAB//2Q==';
const caseData=()=>({id:randomUUID(),title:'Anillo de prueba',status:'published',prompt:'Localiza el detalle.',views:[
  {label:'Frente',src:photo,alt:'Vista frontal'},{label:'Lateral',src:photo,alt:'Vista lateral'}],
  target:{viewIndex:1,x:.6,y:.4,rx:.1,ry:.2},explanation:'Observa el borde junto al cierre.',audioUrl:null});

async function setup() {
  process.env.TQ_DEMO='1';process.env.TQ_DEMO_DATA='prototipo';
  const sections=new Map(),reads=[];
  const key=r=>JSON.stringify([r.kind,r.parent,r.id]);
  const store=createStore(async(name,p)=>{
    const saved=sections.get(p.p_section);
    if (name==='tq_actor') return actorRpc(sections,p);
    if (name==='tq_read') {
      const state=structuredClone(saved || null);
      if (state && p.p_room!==null) state.rows=state.rows.filter(r=>r.kind==='header' || r.parent===p.p_room);
      reads.push({section:p.p_section,room:p.p_room,kinds:state?.rows.map(r=>r.kind) || []});
      return state;
    }
    assert.equal(name,'tq_commit');
    if (p.p_revision!==(saved?.revision || 0)) return false;
    const rows=new Map((saved?.rows || []).map(r=>[key(r),r]));
    for (const r of [...p.p_changes,...p.p_removed]) if (p.p_room!==null) assert.equal(r.parent,p.p_room);
    for (const r of p.p_removed) rows.delete(key(r));
    for (const r of p.p_changes) rows.set(key(r),structuredClone(r));
    sections.set(p.p_section,{revision:p.p_revision+1,votes:0,rows:[...rows.values()]});return true;
  },()=> 'isolated');
  const request={remoteAddress:'127.0.0.1',headers:new Headers()};
  const login=async profile=>(await handleAuth({method:'POST',parts:['demo'],body:{profile},request,store})).cookie.split(';')[0];
  const [admin,celia,marta]=await Promise.all(['admin','celia','marta'].map(login));
  async function call(cookie,method='GET',query='',data,source=origin,headers={}) {
    const res=await jewelerEyeRequest(new Request(endpoint+query,{method,headers:{cookie,origin:source,'x-tq-peer-address':'127.0.0.1','content-type':'application/json',...headers},
      body:data===undefined?undefined:JSON.stringify(data)}),store);
    const body=res.headers.get('content-type')?.includes('json')?await res.json():await res.arrayBuffer();
    return {status:res.status,body,headers:res.headers};
  }
  const answer=(id,version,target)=>({caseId:id,caseVersion:version,accountId:'celia',attemptId:randomUUID(),seenViews:[0,1],viewIndex:target.viewIndex,x:target.x,y:target.y});
  return {store,reads,call,admin,celia,marta,answer,request};
}

test('Personas guarda borradores, publica fotos y archiva de forma versionada y aislada',async()=>{
  const {call,admin,celia,reads}=await setup(), spec=caseData();
  assert.equal((await call('')).status,401);
  assert.equal((await call(celia,'PUT','',spec)).status,403);
  assert.equal((await call(admin,'POST','',spec,'https://otro.example')).status,403);
  const draft={...spec,status:'draft',views:[],prompt:'',explanation:'',target:null};
  assert.equal((await call(admin,'POST','',draft)).body.item.version,1);
  assert.equal((await call(admin,'POST','',draft)).body.item.version,1);
  assert.equal((await call(celia,'GET','?id='+spec.id)).status,404);
  assert.equal((await call(celia,'GET','?image='+spec.id)).status,404);
  assert.equal((await call(admin,'PUT','',{...draft,status:'published',expectedVersion:1})).status,400);
  for (const bad of [{views:[{label:'Foto',src:'data:image/svg+xml;base64,QQ=='}]},{target:{...spec.target,rx:0}},{audioUrl:'javascript:alert(1)'},{audioUrl:'data:audio/wav;base64,QUJD'}]) {
    assert.equal((await call(admin,'PUT','',{...spec,...bad,expectedVersion:1})).status,400);
  }
  const concurrent=await Promise.all([spec,{...spec,title:'Otra ficha'}].map(s=>call(admin,'PUT','',{...s,expectedVersion:1})));
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  const current=(await call(admin,'GET','?id='+spec.id)).body.item;
  assert.equal(current.version,2);assert.deepEqual(current.target,spec.target);
  assert.equal((await call(admin,'PUT','',{...current,expectedVersion:1})).status,200);
  reads.length=0;
  const listed=(await call(celia)).body.cases.find(c=>c.id===spec.id);
  assert.equal(listed.viewCount,2);assert.ok(listed.thumbnailUrl);
  assert.ok(reads.filter(r=>r.section==='jeweler-eye').every(r=>!r.kinds.includes('eyeMedia')));
  const detail=(await call(celia,'GET','?id='+spec.id)).body.item;
  assert.equal(detail.views[0].src,photo);
  assert.doesNotMatch(JSON.stringify(detail),/"target"|"correct"|"explanation"|"audioUrl"/);
  const thumb=await call(celia,'GET','?image='+spec.id);
  assert.equal(thumb.headers.get('content-type'),'image/jpeg');assert.match(thumb.headers.get('cache-control'),/no-store/);
  const archived={id:spec.id,status:'archived',expectedVersion:2};
  assert.equal((await call(admin,'PUT','',archived)).body.item.version,3);
  assert.equal((await call(admin,'PUT','',archived)).body.item.version,3);
  assert.equal((await call(celia,'GET','?id='+spec.id)).status,404);
  assert.equal((await call(celia,'GET','?image='+spec.id)).status,404);
});

test('el alumno necesita otra vista, compara el punto y retoma su propio resultado',async()=>{
  const {call,admin,celia,marta,answer}=await setup(), spec=caseData();
  await call(admin,'POST','',spec);
  const mark=answer(spec.id,1,spec.target);
  assert.equal((await call(celia,'POST','',{...mark,seenViews:[0]})).status,400);
  assert.equal((await call(celia,'POST','',{...mark,x:-.1})).status,400);
  assert.equal((await call(marta,'POST','',mark)).status,403);
  const miss={...mark,x:.686,y:.55};
  const first=(await call(celia,'POST','',miss)).body;
  assert.equal(first.feedback.correct,false);assert.equal(first.completed,false);
  assert.deepEqual(first.feedback.target,spec.target);assert.equal(first.feedback.explanation,spec.explanation);
  assert.deepEqual((await call(celia,'POST','',miss)).body,first);
  assert.equal((await call(celia,'POST','',mark)).status,409);
  assert.equal((await call(marta,'GET','?id='+spec.id)).body.item.feedback,undefined);
  const hit=await call(celia,'POST','',{...mark,attemptId:randomUUID()});
  assert.equal(hit.body.completed,true);assert.equal(hit.body.badgeProgress,1);
  assert.equal((await call(celia,'GET','?id='+spec.id)).body.item.feedback.correct,true);
  await call(admin,'PUT','',{...spec,title:'Otra revisión',expectedVersion:1});
  assert.equal((await call(celia,'POST','',{...mark,attemptId:randomUUID()})).status,409);
  assert.ok(!(await call(celia,'GET','?id='+spec.id)).body.item.completed);
});

test('seis aciertos en piezas distintas conceden la insignia persistente y reparan una escritura interrumpida',async()=>{
  const {call,admin,celia,store,answer}=await setup();
  await store.update('training',null,state=>{const person=state.people.find(p=>p.id==='celia');person.career.awards=person.career.awards.filter(([n])=>n!=='Ojo de joyera');});
  const cases=(await call(celia)).body.cases;
  assert.equal(cases.length,6);
  let last;
  for (const [i,{id}] of cases.entries()) {
    const item=(await call(admin,'GET','?id='+id)).body.item;
    last=answer(id,item.version,item.target);last.seenViews=item.views.map((_,n)=>n);
    if (i===5) {
      const update=store.update;
      store.update=(name,...args)=>{if(name==='training') throw Object.assign(Error('Reintentar'),{status:503});return update(name,...args);};
      assert.equal((await call(celia,'POST','',last)).status,503);store.update=update;
    }
    const result=await call(celia,'POST','',last);
    assert.equal(result.status,200);assert.equal(result.body.completed,true);
    assert.equal(result.body.badgeProgress,i+1);assert.equal(result.body.badgeEarned,i===5);
  }
  assert.equal((await call(celia,'POST','',last)).body.badgeProgress,6);
  const award=(await store.read('training')).people.find(p=>p.id==='celia').career.awards.filter(([n])=>n==='Ojo de joyera');
  assert.equal(award.length,1);assert.match(award[0][1],/seis piezas/);
  await call(admin,'PUT','',{id:cases[0].id,status:'archived',expectedVersion:1});
  assert.equal((await call(celia)).body.badgeEarned,true);
});

test('el espacio de empresa empieza sin piezas de demostración',async()=>{
  const {store,request,call}=await setup();process.env.TQ_DEMO='0';
  process.env.TQ_ADMIN_EMAIL='personas@example.test';process.env.TQ_ADMIN_PASSWORD='Cuenta-pruebas-local';
  const {cookie}=await handleAuth({method:'POST',parts:['login'],request,store,body:{email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD}});
  const result=await call(cookie.split(';')[0]);
  assert.equal(result.status,200);assert.deepEqual(result.body.cases,[]);
});

test('solo el detalle para Personas en la demo LAN ofrece direcciones de las etiquetas',async t=>{
  const savedLan=process.env.TQ_LAN;
  const savedVercel=process.env.VERCEL;
  t.after(()=>{
    if (savedLan===undefined) delete process.env.TQ_LAN; else process.env.TQ_LAN=savedLan;
    if (savedVercel===undefined) delete process.env.VERCEL; else process.env.VERCEL=savedVercel;
  });
  delete process.env.VERCEL;
  process.env.TQ_LAN='1';
  t.mock.method(require('node:os'),'networkInterfaces',()=>({
    loopback:[{family:'IPv4',address:'127.0.0.1',internal:true}],
    wifi:[{family:'IPv4',address:'192.168.9.4',internal:false},{family:'IPv6',address:'fe80::a',internal:false}],
    lan:[{family:'IPv4',address:'10.0.0.9',internal:false},{family:'IPv4',address:'192.168.9.4',internal:false}]
  }));
  const {call,admin,celia,store,request}=await setup();
  const spec=caseData(), query='?id='+spec.id;
  await call(admin,'POST','',spec);
  for (const host of ['127.0.0.1','localhost','[::1]']) {
    const detail=await call(admin,'GET',query,undefined,origin,{host:host+':4231'});
    assert.equal(detail.status,200);
    assert.deepEqual(detail.body.shareOrigins,['http://192.168.9.4:4231','http://10.0.0.9:4231']);
  }
  assert.ok(!('shareOrigins' in (await call(celia,'GET',query)).body));
  assert.ok(!('shareOrigins' in (await call(admin)).body));
  assert.ok(!('shareOrigins' in (await call(admin,'GET',query,undefined,origin,{host:'192.168.9.4:4231'})).body));
  process.env.TQ_LAN='0';
  assert.ok(!('shareOrigins' in (await call(admin,'GET',query)).body));
  process.env.TQ_LAN='1';
  const {demoShareOrigins}=require('../server/request-origin.cjs');
  assert.deepEqual(demoShareOrigins('https://localhost:4531'),['https://192.168.9.4:4531','https://10.0.0.9:4531']);
  process.env.VERCEL='1';
  assert.equal(demoShareOrigins(origin),undefined);
  delete process.env.VERCEL;
  process.env.TQ_DEMO='0';
  process.env.TQ_ADMIN_EMAIL='personas@example.test';process.env.TQ_ADMIN_PASSWORD='Cuenta-pruebas-local';
  const {cookie}=await handleAuth({method:'POST',parts:['login'],request,store,body:{email:process.env.TQ_ADMIN_EMAIL,password:process.env.TQ_ADMIN_PASSWORD}});
  const company=await call(cookie.split(';')[0],'GET',query);
  assert.equal(company.status,200);assert.ok(!('shareOrigins' in company.body));
});
