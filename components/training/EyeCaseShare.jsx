"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {createPortal,flushSync} from "react-dom";
import qrcode from "qrcode-generator";
import {Button,Icon} from "./ui";
import "./eye-case-share.css";

function CaseQR({url}) {
  const {size,path}=useMemo(()=>{
    const qr=qrcode(0,"M");
    qr.addData(url);
    qr.make();
    const count=qr.getModuleCount(), squares=[];
    for (let row=0; row<count; row++) {
      for (let col=0; col<count; col++) {
        if (qr.isDark(row,col)) squares.push(`M${col+4} ${row+4}h1v1h-1z`);
      }
    }
    return {size:count+8,path:squares.join("")};
  },[url]);
  return <svg className="eye-case-qr" role="img" aria-label="Código QR para abrir esta pieza" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
    <rect width={size} height={size} fill="white"/><path d={path} fill="#000"/>
  </svg>;
}

export function EyeCaseShare({item,shareOrigins=[]}) {
  const [origin,setOrigin]=useState(""), [selectedNetwork,setSelectedNetwork]=useState(""), [status,setStatus]=useState(""), [printing,setPrinting]=useState(false);
  const linkField=useRef(null);
  useEffect(()=>{
    setOrigin(window.location.origin);
    const finished=()=>setPrinting(false);
    window.addEventListener("afterprint",finished);
    return ()=>window.removeEventListener("afterprint",finished);
  },[]);
  if (!origin || item.status!=="published") return null;
  const local=["localhost","127.0.0.1","[::1]"].includes(new URL(origin).hostname);
  const networks=local?shareOrigins:[];
  const shareOrigin=networks.includes(selectedNetwork)?selectedNetwork:networks[0] || origin;
  const url=shareOrigin+"/campus/ojo-de-joyera/"+encodeURIComponent(item.id);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Enlace copiado.");
    } catch {
      linkField.current?.select();
      setStatus("Enlace seleccionado. Puedes copiarlo desde el campo.");
    }
  }
  function print() {
    flushSync(()=>setPrinting(true));
    window.print();
  }
  return <details className="eye-case-share">
    <summary><Icon name="qr" size={18}/>Código QR de la pieza</summary>
    <div className="eye-case-share-body">
      <CaseQR url={url}/>
      <div>
        <p>Coloca la etiqueta junto a la pieza de formación para abrir este caso desde el móvil.</p>
        {networks.length>1 && <label className="tx-field"><span>Red para el móvil</span><select value={shareOrigin} onChange={event=>{setSelectedNetwork(event.target.value);setStatus("");}}>
          {networks.map(address=><option key={address} value={address}>{address}</option>)}
        </select></label>}
        {local && <p className="tx-quiet">{networks.length ? "Conecta el móvil a la misma red que este ordenador." :
          "Esta dirección abre el caso en este ordenador. Para usar la etiqueta en un móvil, abre el campus desde su dominio o inicia la demo con la opción 2 de Abrir-Campus."}</p>}
        <label className="tx-field"><span>Enlace al caso</span><input ref={linkField} value={url} readOnly onFocus={e=>e.target.select()}/></label>
        <div className="tx-actions"><Button icon="copy" variant="light" onClick={copy}>Copiar enlace</Button><Button onClick={print}>Imprimir etiqueta</Button></div>
        {status && <small role="status">{status}</small>}
      </div>
    </div>
    {printing && createPortal(<article className="eye-printed-tag"><strong>Ojo de joyera</strong><h1>{item.title}</h1>
      <CaseQR url={url}/><p>Escanea para examinar la pieza en TQ Formación.</p><small>{url}</small></article>,document.body)}
  </details>;
}
