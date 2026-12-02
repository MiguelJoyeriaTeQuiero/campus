"use client";

import {AwardMedal} from "./AwardMedal";
import {prepareCover} from "./CourseHero";
import {ErrorBox,Field,Icon,useAction} from "./ui";
import {coverChoices,homeChoices,sectionChoices} from "./appearance-options";

const accents=[
  ["tq","Azul TQ","#00557f"],["sapphire","Zafiro","#334e99"],["emerald","Esmeralda","#146447"],
  ["amethyst","Amatista","#713e88"],["gold","Oro","#795512"]
];
const themes=[["light","Claro"],["dark","Oscuro"],["system","Según mi dispositivo"]];

function Options({label,value,options,onChange,type}) {
  return <fieldset className="look-fieldset"><legend>{label}</legend>
    <div className={"look-options look-options-"+type}>{options.map(([id,text,color])=><label key={id} className="look-option">
      <input type="radio" name={"look-"+type} checked={value===id} onChange={()=>onChange(id)}/>
      {type==="accent" && <span className="look-swatch" style={{backgroundColor:color}}/>}
      {type==="theme" && <span className={"look-theme-swatch theme-"+id} aria-hidden="true"><i/><b/></span>}
      <span>{text}</span>
    </label>)}</div>
  </fieldset>;
}

export function VisualChoices({draft,photo,change,setPhoto,onPreparing}) {
  const action=useAction();
  function chooseFile(event) {
    const file=event.target.files?.[0];
    event.target.value="";
    if (!file) return;
    action.run(async()=>{
      onPreparing(true);
      try {setPhoto(await prepareCover(file));}
      finally {onPreparing(false);}
    });
  }
  const covers=coverChoices.filter(c=>c.id!=="custom");
  if (photo) covers.push({id:"custom",label:"Mi foto",src:photo});
  return <>
    <section className="tx-panel look-panel"><h2>Color y tema</h2>
      <Options label="Tema" type="theme" options={themes} value={draft.theme} onChange={value=>change("theme",value)}/>
      <Options label="Color de acento" type="accent" options={accents} value={draft.accent} onChange={value=>change("accent",value)}/>
    </section>
    <section className="tx-panel look-panel"><h2>Mi portada</h2>
      <fieldset className="look-fieldset"><legend className="look-sr">Elegir portada</legend>
        <div className="look-cover-grid">{covers.map(cover=><label key={cover.id} className="look-cover">
          <input type="radio" name="look-cover" checked={draft.cover===cover.id} onChange={()=>change("cover",cover.id)}/>
          <span className="look-cover-image">{cover.src && <img alt="" src={cover.src} loading="lazy"/>}<i><Icon name="check" size={14}/></i></span>
          <span>{cover.label}</span>
        </label>)}</div>
      </fieldset>
      <div className="look-photo-actions">
        <label className="tx-button light look-upload"><Icon name="add" size={16}/>Subir una foto<input type="file" accept="image/jpeg,image/png,image/webp" disabled={action.busy} onChange={chooseFile}/></label>
        <label className="tx-button light look-upload look-camera">Hacer una foto<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={action.busy} onChange={chooseFile}/></label>
        {photo && <button className="tx-link" type="button" disabled={action.busy} onClick={()=>setPhoto(null)}>Quitar mi foto</button>}
      </div>
      <small className="look-format">JPG, PNG o WebP de hasta 25 MB.</small>
      {action.busy && <p role="status">Preparando foto…</p>}<ErrorBox message={action.error}/>
      {draft.cover!=="wave" && <Field label="Encuadre vertical"><input type="range" min="0" max="100" step="1" value={draft.coverPosition}
        aria-valuetext={draft.coverPosition+" %"} onChange={event=>change("coverPosition",Number(event.target.value))}/></Field>}
    </section>
    <section className="tx-panel look-panel"><h2>Lectura y espacio</h2>
      <div className="look-pair">
        <Field label="Tamaño de letra"><select value={draft.textSize} onChange={e=>change("textSize",e.target.value)}>
          <option value="normal">Estándar</option><option value="large">Grande</option><option value="larger">Muy grande</option>
        </select></Field>
        <Field label="Espacio entre tarjetas"><select value={draft.spacing} onChange={e=>change("spacing",e.target.value)}>
          <option value="compact">Compacto</option><option value="comfortable">Cómodo</option><option value="spacious">Amplio</option>
        </select></Field>
      </div>
      <label className="look-check"><input type="checkbox" checked={draft.reduceMotion} onChange={e=>change("reduceMotion",e.target.checked)}/>Reducir animaciones</label>
    </section>
  </>;
}

export function HomeChoices({draft,change,procedures}) {
  function move(index,step) {
    const order=draft.homeOrder.slice();
    [order[index],order[index+step]]=[order[index+step],order[index]];
    change("homeOrder",order);
  }
  const sections=sectionChoices.map(({id,label})=>({id,label,type:"section"}));
  const choices=[...sections,...procedures.map(({id,title})=>({id,label:title,type:"procedure"}))];
  const matches=(a,b)=>a.type===b.type && a.id===b.id;
  const selected=draft.shortcuts.map(item=>choices.find(c=>matches(c,item)) ?? {
    ...item,label:item.type==="procedure"?"Procedimiento retirado":"Sección no disponible"
  });
  function add(event) {
    const choice=choices.find(c=>event.target.value===JSON.stringify([c.type,c.id]));
    if (choice && draft.shortcuts.length<3 && !draft.shortcuts.some(s=>matches(s,choice))) {
      change("shortcuts",[...draft.shortcuts,{id:choice.id,type:choice.type}]);
    }
  }
  return <>
    <section className="tx-panel look-panel"><h2>Orden de Inicio</h2><p>Sube los bloques que quieras encontrar primero.</p>
      <ol className="look-order">{draft.homeOrder.map((id,i)=>{
        const block=homeChoices.find(b=>b.id===id);
        if (!block) return null;
        return <li key={id}><span className="look-order-icon"><Icon name={block.icon} size={18}/></span><b>{block.label}</b>
          <button type="button" className="tx-icon-button look-up" disabled={i===0} aria-label={"Subir "+block.label} title="Subir" onClick={()=>move(i,-1)}><Icon name="down" size={17}/></button>
          <button type="button" className="tx-icon-button" disabled={i===draft.homeOrder.length-1} aria-label={"Bajar "+block.label} title="Bajar" onClick={()=>move(i,1)}><Icon name="down" size={17}/></button></li>;
      })}</ol>
    </section>
    <section className="tx-panel look-panel"><h2>Mis accesos rápidos</h2><p>Fija hasta tres secciones o procedimientos en tu portada de Inicio.</p>
      {selected.length>0 && <ul className="look-pins">{selected.map(item=><li key={item.type+":"+item.id}><Icon name={item.type==="section"?"inicio":"store"} size={16}/>
        <span>{item.label}</span><button type="button" className="tx-icon-button" aria-label={"Quitar "+item.label} onClick={()=>change("shortcuts",draft.shortcuts.filter(s=>!matches(s,item)))}><Icon name="close" size={15}/></button></li>)}</ul>}
      <Field label="Añadir acceso rápido"><select value="" onChange={add} disabled={selected.length>=3}><option value="">{selected.length===3?"Tienes tres accesos fijados":"Elige una sección o un procedimiento"}</option>
        {[["section","Secciones"],["procedure","Procedimientos publicados"]].map(([type,title])=>{
          const available=choices.filter(c=>c.type===type && !selected.some(s=>matches(s,c)));
          return available.length>0 && <optgroup label={title} key={type}>{available.map(c=><option key={c.id} value={JSON.stringify([c.type,c.id])}>{c.label}</option>)}</optgroup>;
        })}</select></Field>
    </section>
  </>;
}

export function BadgeChoices({draft,change,awards}) {
  const selected=draft.featuredBadges;
  return <section className="tx-panel look-panel"><h2>Mi vitrina</h2>
    {awards.length ? <>
      <p>Elige hasta tres insignias para mostrar en tu expediente.</p>
      <fieldset className="look-fieldset"><legend className="look-sr">Insignias destacadas</legend><div className="look-badges">
        {awards.map(b=><label className="look-badge-choice" key={b.id}>
          <input type="checkbox" checked={selected.includes(b.id)} disabled={selected.length>=3 && !selected.includes(b.id)}
            onChange={e=>change("featuredBadges",e.target.checked?[...selected,b.id]:selected.filter(id=>id!==b.id))}/>
          <AwardMedal title={b.title}/><span><b>{b.title}</b>{b.description && <small>{b.description}</small>}</span>
        </label>)}</div></fieldset>
      <Field label="Insignia junto al avatar"><select value={draft.favoriteBadge || ""} onChange={e=>change("favoriteBadge",e.target.value || null)}>
        <option value="">Sin insignia favorita</option>{awards.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}
      </select></Field>
    </> : <p>Cuando consigas tu primera insignia podrás colocarla en tu vitrina y lucirla junto al avatar.</p>}
  </section>;
}
