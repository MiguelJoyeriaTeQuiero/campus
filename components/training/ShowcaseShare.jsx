"use client";

import {useEffect,useRef,useState} from "react";
import {Button} from "./ui";
import "./showcase-share.css";

export function ShowcaseShare({id,shareOrigins=[]}) {
  const [origin,setOrigin]=useState(""), [network,setNetwork]=useState("");
  const [copied,setCopied]=useState(false), [manual,setManual]=useState(false);
  const input=useRef(null);
  useEffect(()=>{setOrigin(window.location.origin);},[]);
  useEffect(()=>{if (manual) input.current?.select();},[manual]);
  if (!id || !origin) return null;

  const local=["localhost","127.0.0.1","[::1]"].includes(new URL(origin).hostname);
  const networks=local?shareOrigins:[];
  const address=networks.includes(network)?network:networks[0] || origin;
  const link=address+"/campus/escaparate/"+encodeURIComponent(id);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);setManual(false);
    } catch {
      setCopied(false);setManual(true);input.current?.select();
    }
  }
  return <div className="sc-share">
    {networks.length>1 && <label className="tx-field"><span>Red del móvil</span><select value={address} onChange={event=>{
      setNetwork(event.target.value);setCopied(false);setManual(false);
    }}>{networks.map(item=><option key={item} value={item}>{item}</option>)}</select></label>}
    <Button icon={copied?"check":"copy"} variant="light" onClick={copy}>{copied?"Enlace copiado":"Copiar enlace"}</Button>
    <span role="status" className="sc-share-status">{copied && "Enlace de la vitrina copiado."}</span>
    {manual && <label className="tx-field"><span>Copia este enlace para compartir la vitrina</span>
      <input ref={input} value={link} readOnly onFocus={event=>event.target.select()}/></label>}
    {local && <small>{networks.length?"El enlace se puede abrir desde la misma red Wi-Fi.":
      "Este enlace funciona en este ordenador. Para probar con móviles, abre la demo con la opción 2 de Abrir-Campus."}</small>}
  </div>;
}
