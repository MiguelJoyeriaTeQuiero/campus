"use client";

import { useState } from "react";
import { Button, ErrorBox, Modal, useAction } from "./ui";
import "./profile.css";

const backgrounds = ["#d9edf6","#e8e2d7","#e0eae4","#e8e3f0","#f4e3df"];
const skinTones = ["#f3c7a6","#dea37c","#b97e58","#955d43","#734b39"];
const hairColors = ["#342a2b","#624334","#96724c","#ba9c78","#64585a"];
const sweaters = ["#164f69","#42776b","#815d70","#415f86","#946c53"];
const hairlines = [
  "M32 44q-3-24 17-28 25-2 23 29l-7-10q-15 2-23-8-1 12-10 17Z",
  "M31 44q-4-10 1-15-2-9 7-11 5-10 15-6 10-7 16 3 12 0 9 10 5 8-7 20l-4-14q-15 7-31 0Z",
  "M31 47q-5-26 13-31 29-8 30 29l-5-6q-1-12-5-14-4 12-26 14l-2 9Z",
  "M33 35q2-19 19-19 18 0 20 21-7-9-18-9-11-3-21 7Z"
];
const womensHair = [
  // Bob, waves, bun and short crop. The back layer sits behind the shoulders.
  ["M30 46q-4-31 22-32 26 0 23 30l4 24q-6 8-20 4H40q-13 3-17-4Z","M31 49q-8-34 20-35 22 0 23 31l-6-5q0-11-8-16-7 11-22 14l-3 13Z"],
  ["M29 41q-2-26 22-27 24-1 25 26-2 10 5 21 5 10 0 20l-14-3-7-15H43l-8 15-15 2q-3-9 4-21Z","M30 46q-5-28 18-31 26-5 28 30-10-2-19-20-4 9-18 15l-5 10Z"],
  ["M44 21q-5-11 5-15 13-6 18 5 3 9-7 15Z","M31 46q-4-28 18-31 22-5 25 27l-5 3q-1-12-10-19-11 11-23 13l-2 9Z"],
  ["","M31 46q-7-16 2-23 3-10 16-9 14-7 23 3 7 11-1 23l-5-9q-10 8-23 4l-7 11Z"]
];
const partIndex = (seed,shift,count) => ((seed >>> shift) & 31) % count;
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
function Portrait({seed,style}) {
  const pick = (list,shift) => list[partIndex(seed,shift,list.length)];
  const skin=pick(skinTones,5), hair=pick(hairColors,10);
  const glasses=(seed & 0x40000000)!==0;
  const [backHair,frontHair] = style==="woman" ? pick(womensHair,22) : ["",pick(hairlines,22)];
  const face = style==="man"
    ? "M32 39q0-20 20-20t20 20l-1 16-7 11-9 4h-7l-10-5-6-11Z"
    : "M32 39q0-20 20-20t20 20l-2 12q-2 17-18 19-17-2-19-19Z";
  return <svg viewBox="0 0 104 104" aria-hidden="true" focusable="false">
    <rect width="104" height="104" fill={pick(backgrounds,0)}/>
    {backHair && <path d={backHair} fill={hair}/>}
    <path d="M8 110q2-31 34-38h20q32 7 34 38Z" fill={pick(sweaters,16)}/>
    <path d="M43 63h18v12q-9 10-18 0Z" fill={skin}/>
    <path d="M43 66q10 8 18 1v3q-10 8-18 2Z" fill="#654638" opacity=".23"/>
    <g fill={skin}><ellipse cx="32" cy="48" rx="4" ry="6"/><ellipse cx="72" cy="48" rx="4" ry="6"/>
      <path d={face}/></g>
    <path d={frontHair} fill={hair}/>
    {style==="man" && <g stroke={hair} strokeWidth="2" fill="none" strokeLinecap="round"><path d="m39 41 7 1m12 0 7-1"/></g>}
    {style==="man" && (seed & 0x10000000)!==0 && <path d="m33 49 6 9 5 3q8 6 16 0l5-3 6-9-1 8-6 9-9 4h-7l-10-5-5-9Z" fill={hair} opacity=".7"/>}
    <g fill="#382f31"><circle cx="43" cy="46" r="1.7"/><circle cx="61" cy="46" r="1.7"/></g>
    <g fill="none" strokeLinecap="round"><path d="m52 48-1 6h3" stroke="#674b48" opacity=".6"/>
      <path d="M47 58q5 4 10 0" stroke="#754f4c" strokeWidth="1.7"/></g>
    {glasses && <g fill="none" stroke="#24485b" strokeWidth="1.8"><rect x="36" y="41" width="13" height="10" rx="4"/><rect x="55" y="41" width="13" height="10" rx="4"/><path d="M49 45q3-2 6 0"/></g>}
  </svg>;
}
export function Picture({image,initials}) {
  if (image?.kind==='photo') return <img src={image.src} alt=""/>;
  if (image?.kind==='avatar') return <Portrait seed={image.seed} style={image.style}/>;
  return initials;
}

async function resizePhoto(file) {
  if (!file || file.size > 25*1024*1024) throw Error("Elige una imagen de hasta 25 MB.");
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    await img.decode().catch(()=>{throw Error("El navegador no ha podido leer la foto. Prueba con JPG, PNG o WebP.");});
    const size=Math.min(img.naturalWidth,img.naturalHeight);
    if (!size) throw Error("La imagen está vacía.");
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=320;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,320,320);
    ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,320,320);
    return {kind:"photo",src:canvas.toDataURL("image/jpeg",.84)};
  } finally { URL.revokeObjectURL(url); }
}

export function ProfilePictureEditor({initial,initials,onSave,onClose}) {
  const [draft,setDraft]=useState(initial);
  const action=useAction();
  function chooseFile(event) {
    const file=event.target.files?.[0];
    event.target.value="";
    if (file) action.run(async()=>setDraft(await resizePhoto(file)));
  }
  function generate() {
    const seed=randomSeed();
    const style=draft?.style ?? ((seed & 0x80000000) ? "woman" : "man");
    setDraft({kind:"avatar",seed,style});
  }
  function chooseStyle(style) {
    const seed=draft?.kind==="avatar" ? draft.seed : randomSeed();
    setDraft({kind:"avatar",seed,style});
  }
  function changePart(shift,index) {
    setDraft(current=>({...current,seed:((current.seed & ~(31 << shift)) | (index << shift)) >>> 0}));
  }
  return <Modal title="Imagen de perfil" onClose={()=>{if (!action.busy) onClose();}}>
    <div className="profile-editor">
      <div className="profile-preview" role="img" aria-label="Vista previa de tu imagen de perfil"><Picture image={draft} initials={initials}/></div>
      <fieldset className="profile-avatar-style" disabled={action.busy}>
        <legend>Estilo del avatar</legend>
        <div>{[["man","Hombre"],["woman","Mujer"]].map(([value,label])=><label key={value}>
          <input type="radio" name="avatar-style" value={value}
            checked={draft?.kind==="avatar" && draft.style===value} onChange={()=>chooseStyle(value)}/>
          <span>{label}</span>
        </label>)}</div>
      </fieldset>
      <Button variant="light" onClick={generate} disabled={action.busy}>{draft?.kind==="avatar"?"Generar otro avatar":"Generar un avatar"}</Button>
      {draft?.kind==="avatar" && <div className="profile-palette">
        {[[5,"Tono de piel",skinTones],[0,"Fondo",backgrounds]].map(([shift,label,colors])=><fieldset key={shift}>
          <legend>{label}</legend>
          {colors.map((color,i)=><button type="button" key={color} style={{backgroundColor:color}}
            aria-label={label+" "+(i+1)} aria-pressed={partIndex(draft.seed,shift,colors.length)===i}
            disabled={action.busy} onClick={()=>changePart(shift,i)}/>)}
        </fieldset>)}
      </div>}
      <div className="profile-photo-options">
        <label className="tx-button light">Elegir foto<input type="file" accept="image/*" disabled={action.busy} onChange={chooseFile}/></label>
        <label className="tx-button light profile-camera">Hacer una foto<input type="file" accept="image/*" capture="user" disabled={action.busy} onChange={chooseFile}/></label>
      </div>
      {draft && <button className="tx-link" type="button" disabled={action.busy} onClick={()=>setDraft(null)}>Usar mis iniciales</button>}
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" disabled={action.busy} onClick={onClose}>Cancelar</Button>
        <Button disabled={action.busy || draft===initial} onClick={()=>action.run(()=>onSave(draft))}>Guardar imagen</Button></div>
    </div>
  </Modal>;
}
