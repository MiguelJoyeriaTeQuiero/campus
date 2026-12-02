'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {handleTraining}=require('../server/training.cjs');
const {encode,decode}=require('../server/campus-records.cjs');
const admin={id:'admin',role:'admin'};

function campus() {
  const rows=new Map();
  const store={
    read:(section,initial)=>rows.has(section)?decode(rows.get(section)):structuredClone(initial),
    update(section,initial,fn) {
      const state=this.read(section,initial);
      const result=fn(state);
      rows.set(section,encode(section,state));
      return result;
    }
  };
  return (method,path,body,actor=admin)=>handleTraining({method,parts:path.split('/'),body,actor,store});
}

test('el administrador publica un archivo confirmado y el alumno solo abre materiales visibles',async t=>{
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://storage.example.test';
  process.env.SUPABASE_SECRET_KEY='sb_secret_test';
  const uploaded=new Map();
  let created=false;
  t.mock.method(global,'fetch',async (url,options)=>{
    const path=new URL(url).pathname.replace('/storage/v1/','');
    assert.equal(options.headers.apikey,'sb_secret_test');
    if (path.startsWith('bucket/') && options.method==='GET') return Response.json(created?{public:false}:{message:'Bucket not found'},{status:created?200:404});
    if (path==='bucket') {assert.equal(JSON.parse(options.body).public,false);created=true;return Response.json({});}
    if (path.startsWith('object/upload/sign/')) return Response.json({url:'/'+path+'?token=sample'});
    if (path.startsWith('object/info/')) {
      const metadata=uploaded.get(path.slice('object/info/'.length));
      return Response.json({metadata},{status:metadata?200:404});
    }
    if (path.startsWith('object/sign/')) return Response.json({signedURL:'/'+path+'?token=read'});
    assert.fail('Llamada de almacenamiento inesperada');
  });
  const call=campus();
  const me=await call('POST','people',{name:'Estudiante',email:'alumna@example.test'});
  const student={id:me.id,role:'employee',email:me.email};
  const course=await call('POST','courses',{title:'Protocolo de tienda'});
  const route='courses/'+course.id+'/materials';
  const file={name:'Venta en efectivo.pdf',size:1024};
  await assert.rejects(call('POST',route+'/prepare',file,student),{status:403});
  await assert.rejects(call('POST',route+'/prepare',{...file,size:0}),{status:400});
  await assert.rejects(call('POST',route+'/prepare',{...file,name:'archivo.html'}),{status:400});
  const prepared=await call('POST',route+'/prepare',file);
  const uploadPath=new URL(prepared.uploadUrl).pathname.split('/upload/sign/')[1];
  const payload={...file,id:prepared.id,title:'Venta en efectivo',kind:'file'};
  await assert.rejects(call('POST',route,payload),{status:409});
  uploaded.set(uploadPath,{size:file.size,mimetype:prepared.mime});
  const item=await call('POST',route,payload);
  await call('POST',route,payload);
  await call('POST',route,{title:'Guía',kind:'link',href:'https://example.test/guia'});
  await call('POST',route,{title:'Objetivos',kind:'text',text:'Primera línea.\nSegunda línea.'});
  const materials=(await call('GET','snapshot',null,student)).courses[0].materials;
  assert.deepEqual(materials.map(m=>m.kind),['file','link','text']);
  const download=await call('GET',route+'/'+item.id,null,student);
  assert.match(download.href,/\/object\/sign\//);
  await assert.rejects(call('PUT',route+'/'+item.id,{hidden:true},student),{status:403});
  await call('PUT',route+'/'+item.id,{hidden:true});
  await assert.rejects(call('GET',route+'/'+item.id,null,student),{status:404});
  assert.equal((await call('GET','snapshot',null,student)).courses[0].materials.length,2);
  await call('PUT',route+'/'+item.id,{hidden:false});
  await call('PUT','courses/'+course.id,{active:false});
  await assert.rejects(call('GET',route+'/'+item.id,null,student),{status:404});
  const second=await call('POST','courses',{title:'Otro curso'});
  await assert.rejects(call('POST','courses/'+second.id+'/materials',payload),{status:409});
});

test('la imagen de perfil persiste por cuenta y solo admite fotos o avatares del campus',async()=>{
  const call=campus(), actor={id:'alumna',role:'employee'}, other={id:'otro',role:'employee'};
  const image={kind:'avatar',seed:29381992};
  await call('PUT','profile',{image,id:other.id},actor);
  assert.deepEqual(await call('GET','profile',null,actor),{image});
  assert.deepEqual(await call('GET','profile',null,other),{image:null});
  for (const style of ['man','woman']) {
    const styled={...image,style};
    await call('PUT','profile',{image:styled},actor);
    assert.deepEqual(await call('GET','profile',null,actor),{image:styled});
  }
  await assert.rejects(call('PUT','profile',{image:{...image,style:'invalid'}},actor),{status:400});
  assert.equal((await call('GET','profile',null,actor)).image.style,'woman');
  await assert.rejects(call('PUT','profile',{image:{kind:'photo',src:'data:image/svg+xml,...'}},actor),{status:400});
  await assert.rejects(call('PUT','profile',{image:{kind:'avatar',seed:-1}},actor),{status:400});
  await assert.rejects(call('PUT','profile',{image:null},null),{status:401});
  const src='data:image/jpeg;base64,'+require('node:fs').readFileSync(require.resolve('../public/fotos/joya-oro.webp')).toString('base64');
  await assert.rejects(call('PUT','profile',{image:{kind:'photo',src}},actor),{status:400});
  // An 8 × 8 JPEG swatch produced by an image encoder.
  const photo={kind:'photo',src:'data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABgf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCGAWpu/9k='};
  await call('PUT','profile',{image:photo},actor);
  assert.deepEqual((await call('GET','profile',null,actor)).image,photo);
  await call('PUT','profile',{image:null},actor);
  assert.deepEqual(await call('GET','profile',null,actor),{image:null});
});
