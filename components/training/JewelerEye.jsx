"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useState} from "react";
import {AwardMedal} from "./AwardMedal";
import {EyeCasePlayer} from "./EyeCasePlayer";
import {EyeCaseShare} from "./EyeCaseShare";
import {JewelerEyeEditor} from "./JewelerEyeEditor";
import {Button,Empty,ErrorBox,Icon} from "./ui";
import "./jeweler-eye.css";

const base="/campus/ojo-de-joyera";
const statusNames={draft:"Borrador",published:"Publicado",archived:"Archivado"};
const casePath=id=>base+"/"+encodeURIComponent(id);

async function eyeRequest(query="",options) {
  const res=await fetch(base+"/api"+query,{cache:"no-store",credentials:"same-origin",...options});
  const json=await res.json().catch(()=>null);
  if (!res.ok || !json) {
    throw Object.assign(Error(json?.message || "No se pudo abrir la práctica de taller."),{status:res.status});
  }
  return json;
}

function BackToCollection() {
  return <Link href={base} className="eye-back"><Icon name="back" size={16}/>Ojo de joyera</Link>;
}

function Collection({model,admin}) {
  const {cases,badgeEarned,badgeGoal,badgeProgress}=model;
  return <div className="eye-collection">
    <header className="eye-entry">
      <div className="eye-entry-copy">
        <h1>Ojo de <em>joyera</em></h1>
        <p>{admin?"Prepara las piezas que el equipo examinará en tienda. Cada ficha puede tener su propio QR.":"Amplía una pieza, marca el detalle que revisarías y compara tu mirada con la del taller."}</p>
        {admin ? <Link className="tx-button" href={base+"/nuevo"}><Icon name="add" size={16}/>Crear un caso</Link> :
          <div className="eye-progress">
            <AwardMedal title="Ojo de joyera"/>
            <div>{badgeEarned ? <Link className="tx-link" href="/campus/expediente">Ver mi insignia <Icon name="arrow" size={14}/></Link> :
              <><span>{badgeProgress} de {badgeGoal} piezas para la insignia</span>
                <progress aria-label="Piezas resueltas para la insignia Ojo de joyera" value={badgeProgress} max={badgeGoal}/></>}
            </div>
          </div>}
      </div>
      <div className="eye-entry-photo" aria-hidden="true"/>
    </header>
    <section aria-labelledby="eye-cases-title">
      <div className="eye-section-heading"><h2 id="eye-cases-title">{admin?"Casos del taller":"Piezas para examinar"}</h2></div>
      {cases.length ? <ul className="eye-case-list">{cases.map(item=>{
        const status=admin ? statusNames[item.status] : item.completed ? "Resuelta" : item.attempted ? "Para repasar" : null;
        return <li key={item.id}><Link className="eye-case-card" href={casePath(item.id)}>
          <div className="eye-card-photo">{item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" loading="lazy"/>}
            {status && <span className="eye-case-status">{!admin && item.completed && <Icon name="check" size={14}/>} {status}</span>}
          </div>
          <div className="eye-card-caption"><div><h3>{item.title}</h3>
            <p>{item.viewCount===1?"Una vista":item.viewCount+" vistas"}</p></div><Icon name="arrow" size={19}/></div>
        </Link></li>;
      })}</ul> : <Empty title={admin?"Aún no hay piezas de práctica":"Pronto encontrarás piezas para examinar"}>
        {admin?"Crea un caso con una fotografía y el detalle que revisaría el taller.":"Los casos aparecerán aquí cuando Personas los publique."}
      </Empty>}
    </section>
  </div>;
}

export function JewelerEye({admin,user,route,refresh}) {
  const router=useRouter(), id=route[1];
  const creating=id==="nuevo", editing=route[2]==="editar";
  const invalid=route.length>3 || (route[2] && (!editing || creating)) || ((creating || editing) && !admin);
  const [model,setModel]=useState(null), [error,setError]=useState(null), [serial,setSerial]=useState(0);
  useEffect(()=>{
    if (creating || invalid) return;
    const controller=new AbortController();
    setModel(null);setError(null);
    load();
    async function load() {
      try {
        const result=await eyeRequest(id?"?id="+encodeURIComponent(id):"",{signal:controller.signal});
        if (result.accountId!==user.id || (id ? result.item?.id!==id : !Array.isArray(result.cases))) throw Error("No se pudo confirmar la práctica para esta cuenta.");
        if (!controller.signal.aborted) setModel(result);
      } catch(reason) {
        if (!controller.signal.aborted) setError(reason);
      }
    }
    return ()=>controller.abort();
  },[id,user.id,creating,invalid,serial]);
  function retry() {setSerial(value=>value+1);}
  if (invalid) return <><BackToCollection/><Empty title="Página no disponible"/></>;
  if (error) return <><BackToCollection/>{error.status===404 ? <Empty title="Pieza no disponible">Consulta las piezas publicadas en Ojo de joyera.</Empty> :
    <div className="tx-panel eye-retry"><ErrorBox message={error.message}/><Button onClick={retry}>Volver a intentar</Button></div>}</>;
  if (!creating && !model) return <div className="tx-loading" role="status"><span/>Abriendo el taller.</div>;
  if (creating || editing) return <><BackToCollection/>
    <JewelerEyeEditor item={creating?null:model.item} user={user} onSaved={caseId=>router.push(caseId?casePath(caseId):base)} onCancel={()=>router.push(creating?base:casePath(id))}/></>;
  if (!id) return <Collection model={model} admin={admin}/>;
  const {item}=model;
  async function submit(command) {
    const result=await eyeRequest("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)});
    if (result.accountId!==user.id || !result.feedback?.target || !result.feedback?.mark) throw Error("El campus no ha podido confirmar tu observación.");
    setModel(current=>({...current,badgeEarned:result.badgeEarned,badgeProgress:result.badgeProgress,
      item:{...current.item,completed:result.completed,feedback:result.feedback}}));
    if (result.badgeEarned && !model.badgeEarned) refresh?.().catch(()=>{});
    return result;
  }
  return <div className="eye-case">
    <BackToCollection/>
    <header className="eye-case-heading">
      <div>{item.demoExample && <span className="eye-case-example">Pieza de muestra</span>}
        <h1>{item.title}</h1><p>{item.prompt}</p>
      </div>
      {admin && <div className="eye-admin-tools"><span>{statusNames[item.status]}</span><Link className="tx-button light" href={casePath(id)+"/editar"}><Icon name="edit" size={16}/>Editar caso</Link></div>}
    </header>
    <EyeCasePlayer key={item.id+"-"+item.version} item={item} accountId={user.id} admin={admin} submit={submit}
      badgeEarned={model.badgeEarned} retryLoad={retry}/>
    {admin && item.status==="published" && <EyeCaseShare item={item} shareOrigins={model.shareOrigins}/>}
  </div>;
}
