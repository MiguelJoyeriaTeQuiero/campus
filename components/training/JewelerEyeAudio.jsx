"use client";

import {useEffect,useRef,useState} from "react";
import {Button,ErrorBox,Icon} from "./ui";

const maxBytes=1024*1024;
const formats={mp3:"audio/mpeg",m4a:"audio/mp4",mp4:"audio/mp4",wav:"audio/wav",webm:"audio/webm"};

async function audioSource(blob,mime) {
  if (!mime || !Object.values(formats).includes(mime)) throw Error("Elige un audio MP3, M4A, WAV o WebM.");
  if (!blob.size || blob.size>maxBytes) throw Error("El audio debe tener contenido y pesar como máximo 1 MB.");
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve("data:"+mime+";base64,"+String(reader.result).split(",")[1]);
    reader.onerror=()=>reject(Error("No se pudo leer el audio."));
    reader.readAsDataURL(blob);
  });
}

export function JewelerEyeAudio({value,onChange,onBusy,disabled}) {
  const [available,setAvailable]=useState(false),[phase,setPhase]=useState(""),[error,setError]=useState("");
  const mounted=useRef(false),active=useRef(null),take=useRef(0);
  useEffect(()=>{
    mounted.current=true;
    setAvailable(Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder!=="undefined"));
    return ()=>{
      mounted.current=false;
      ++take.current;
      const session=active.current;
      active.current=null;
      if (session) {
        clearTimeout(session.timer);
        if (session.recorder.state!=="inactive") session.recorder.stop();
        session.stream.getTracks().forEach(track=>track.stop());
      }
    };
  },[]);
  function busy(value) {setPhase(value);onBusy(Boolean(value));}
  async function upload(e) {
    const file=e.target.files?.[0];
    e.target.value="";
    if (!file) return;
    busy("file");setError("");
    try {
      const src=await audioSource(file,formats[file.name.split(".").pop()?.toLowerCase()]);
      if (mounted.current) onChange(src);
    } catch (reason) {if (mounted.current) setError(reason.message);}
    finally {if (mounted.current) busy("");}
  }
  async function record() {
    const attempt=++take.current;
    busy("permission");setError("");
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if (!mounted.current || attempt!==take.current) {stream.getTracks().forEach(track=>track.stop());return;}
      const mime=["audio/webm;codecs=opus","audio/mp4","audio/webm"].find(type=>MediaRecorder.isTypeSupported(type));
      if (!mime) throw Error("Este navegador no puede grabar en un formato compatible. Puedes subir un archivo.");
      const recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000});
      const chunks=[];
      let failed=false;
      recorder.ondataavailable=event=>{if (event.data.size) chunks.push(event.data);};
      recorder.onerror=()=>{failed=true;if (recorder.state!=="inactive") recorder.stop();};
      recorder.onstop=async()=>{
        const session=active.current;
        if (session?.recorder===recorder) {clearTimeout(session.timer);active.current=null;}
        stream.getTracks().forEach(track=>track.stop());
        if (!mounted.current || attempt!==take.current) return;
        busy("file");
        try {
          if (failed) throw Error("No se pudo completar la grabación. Vuelve a grabar o sube un archivo.");
          const type=mime.split(";")[0];
          const src=await audioSource(new Blob(chunks,{type}),type);
          if (mounted.current) onChange(src);
        } catch (reason) {if (mounted.current) setError(reason.message);}
        finally {if (mounted.current) busy("");}
      };
      recorder.start();
      active.current={stream,recorder,timer:setTimeout(()=>{if (recorder.state==="recording") recorder.stop();},30000)};
      busy("recording");
    } catch (reason) {
      stream?.getTracks().forEach(track=>track.stop());
      if (!mounted.current || attempt!==take.current) return;
      setError(reason.name==="NotAllowedError"?"El micrófono no está disponible. Puedes subir una grabación.":reason.message || "No se pudo iniciar el micrófono.");
      busy("");
    }
  }
  return <div className="eye-editor-audio">
    <h3>Voz del taller <small>Opcional</small></h3>
    <p className="tx-quiet">Graba hasta 30 segundos o sube un audio MP3, M4A, WAV o WebM de hasta 1 MB.</p>
    {value && <audio src={value} controls preload="metadata" aria-label="Escuchar explicación del taller"/>}
    <div className="eye-editor-actions">
      {phase==="recording" ? <Button variant="light" onClick={()=>{if(active.current?.recorder.state==="recording")active.current.recorder.stop();}}>Detener grabación</Button> :
        available && <Button variant="light" disabled={disabled || !!phase} onClick={record}>Grabar voz</Button>}
      {phase==="permission" && <button className="tx-link" type="button" onClick={()=>{++take.current;busy("");}}>Cancelar grabación</button>}
      <label className="tx-button light eye-upload"><Icon name="add" size={15}/>Subir audio
        <input type="file" accept=".mp3,.m4a,.mp4,.wav,.webm" onChange={upload} disabled={disabled || !!phase}/>
      </label>
      {value && <button className="tx-link" type="button" disabled={disabled || !!phase} onClick={()=>onChange(null)}>Quitar audio</button>}
    </div>
    {phase && <small role="status">{phase==="recording"?"Grabando la explicación.":phase==="permission"?"Esperando permiso del micrófono.":"Preparando el audio."}</small>}
    <ErrorBox message={error}/>
  </div>;
}
