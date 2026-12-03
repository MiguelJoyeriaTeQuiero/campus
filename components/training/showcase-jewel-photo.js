const maxEdge=768;
const maxBytes=900*1024;
const accepted=new Set(["image/jpeg","image/png","image/webp"]);

function canvasOf(width,height) {
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  return canvas;
}

export async function readJewelPhoto(file) {
  if(!(accepted.has(file.type) || (!file.type && /\.(jpe?g|png|webp)$/i.test(file.name)))) {
    throw Error("Elige una foto JPG, PNG o WebP.");
  }
  if(!file.size || file.size>25*1024*1024)throw Error("La foto debe pesar como máximo 25 MB.");
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode().catch(()=>{throw Error("No se pudo leer la foto. Prueba con otra imagen.");});
    const scale=Math.min(1,maxEdge/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=canvasOf(Math.max(1,Math.round(image.naturalWidth*scale)),Math.max(1,Math.round(image.naturalHeight*scale)));
    const context=canvas.getContext("2d",{willReadFrequently:true});
    if(!context)throw Error("El dispositivo no ha podido preparar la foto.");
    context.imageSmoothingQuality="high";
    context.drawImage(image,0,0,canvas.width,canvas.height);
    return canvas;
  } finally {URL.revokeObjectURL(url);}
}

function removePlainBackground(pixels,width,height) {
  const perimeter=[];
  for(let x=0;x<width;x+=Math.max(1,Math.floor(width/40)))perimeter.push(x,(height-1)*width+x);
  for(let y=0;y<height;y+=Math.max(1,Math.floor(height/40)))perimeter.push(y*width,y*width+width-1);
  const opaque=perimeter.filter(i=>pixels[i*4+3]>230);
  if(opaque.length<perimeter.length*.4)throw Error("La foto ya tiene transparencia en los bordes. Puedes usarla tal como está.");
  const background=[0,1,2].map(channel=>{
    const values=opaque.map(i=>pixels[i*4+channel]).sort((a,b)=>a-b);
    return values[Math.floor(values.length/2)];
  });
  const [red,green,blue]=background;
  const distance=i=>Math.max(Math.abs(pixels[i*4]-red),Math.abs(pixels[i*4+1]-green),Math.abs(pixels[i*4+2]-blue));
  if(opaque.filter(i=>distance(i)<=30).length<opaque.length*.72) {
    throw Error("El fondo tiene varios tonos. Puedes usar la foto original o elegir una con fondo liso.");
  }

  // Only erase nearby background colours that can be reached from an edge.
  // Similar colours inside a jewel stay intact unless connected to that edge.
  const visited=new Uint8Array(width*height);
  const queue=new Int32Array(width*height);
  let head=0,tail=0;
  function visit(index) {
    if(visited[index])return;
    visited[index]=1;
    if(pixels[index*4+3]>8 && distance(index)>30)return;
    pixels[index*4+3]=0;
    queue[tail++]=index;
  }
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(head<tail) {
    const i=queue[head++],x=i%width;
    if(x>0)visit(i-1);
    if(x<width-1)visit(i+1);
    if(i>=width)visit(i-width);
    if(i+width<pixels.length/4)visit(i+width);
  }
}

function visibleArea(data,width,height) {
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++) {
    for(let x=0;x<width;x++) {
      if(data[(y*width+x)*4+3]<=8)continue;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=y;
    }
  }
  if(right<left)throw Error("No se distingue la joya en esta imagen. Prueba con otra foto o conserva el fondo.");
  return {x:left,y:top,width:right-left+1,height:bottom-top+1};
}

function asDataUrl(blob) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error("No se pudo abrir la imagen preparada."));
    reader.readAsDataURL(blob);
  });
}

export async function prepareJewelImage(original,removeBackground) {
  const {width,height}=original;
  const pixels=original.getContext("2d").getImageData(0,0,width,height);
  if(removeBackground)removePlainBackground(pixels.data,width,height);
  const bounds=visibleArea(pixels.data,width,height);
  const cropped=canvasOf(bounds.width,bounds.height);
  cropped.getContext("2d").putImageData(pixels,-bounds.x,-bounds.y);
  let output=cropped;
  while(true) {
    const blob=await new Promise(resolve=>output.toBlob(resolve,"image/png"));
    if(!blob)throw Error("No se pudo preparar la foto en este dispositivo.");
    if(blob.size<=maxBytes)return asDataUrl(blob);
    output=canvasOf(Math.max(1,Math.floor(output.width*.75)),Math.max(1,Math.floor(output.height*.75)));
    const context=output.getContext("2d");
    context.imageSmoothingQuality="high";
    context.drawImage(cropped,0,0,output.width,output.height);
  }
}
