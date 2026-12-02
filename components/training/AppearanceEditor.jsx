"use client";

import {useState} from "react";
import {AppearancePreview} from "./AppearancePreview";
import {BadgeChoices,HomeChoices,VisualChoices} from "./AppearanceChoices";
import {useAppearance} from "./appearance-context";
import {getEarnedBadges} from "./appearance-options";
import {Button,ErrorBox,Icon,Intro,Modal,useAction} from "./ui";
import "./appearance-editor.css";

const sections=[["visual","Aspecto"],["home","Inicio"],["badges","Insignias"]];

export function AppearanceEditor({data,user,notice}) {
  const {preferences,customCover,procedures,profileImage,version,loading,error,reload,save,reset}=useAppearance();
  const [section,setSection]=useState("visual");
  const [edit,setEdit]=useState(null), [preparing,setPreparing]=useState(false);
  const [confirmReset,setConfirmReset]=useState(false),[conflict,setConflict]=useState(false),[failure,setFailure]=useState("");
  const action=useAction();
  const busy=action.busy || preparing;
  const draft=edit?.draft ?? preferences;
  const photo=edit ? edit.photo : customCover;
  const changed=edit!==null;
  const person=data.me || user;
  function update(apply) {
    setFailure("");
    setEdit(previous=>{
      const current=previous ?? {draft:preferences,photo:customCover,base:preferences,basePhoto:customCover,version};
      const next=apply(current);
      if (next.photo===next.basePhoto && JSON.stringify(next.draft)===JSON.stringify(next.base)) return null;
      return next;
    });
  }
  const change=(key,value)=>update(current=>({...current,draft:{...current.draft,[key]:value}}));
  function choosePhoto(src) {
    update(current=>({...current,photo:src,draft:{...current.draft,
      cover:src?"custom":current.draft.cover==="custom"?"wave":current.draft.cover,
      coverPosition:src?50:current.draft.coverPosition}}));
  }
  function discard() {
    setEdit(null);setConflict(false);setConfirmReset(false);setFailure("");
  }
  function commit(restoring) {
    action.run(async()=>{
      setFailure("");
      const expected=edit?.version ?? version;
      try {
        if (restoring) await reset(expected);
        else await save(draft,photo===edit?.basePhoto?undefined:photo,expected);
      } catch(err) {
        setConfirmReset(false);
        if (err.status===409) setConflict(true);
        else {
          setFailure(err.message);
          if (err.status===400) await reload().catch(()=>{});
        }
        return;
      }
      discard();notice(restoring?"Estilo TQ restaurado":"Aspecto guardado en tu cuenta");
    });
  }
  const refresh=()=>action.run(async()=>{
    try {if (await reload()) discard();}
    catch(err) {setFailure(err.message);}
  });
  if ((loading || !draft) && !error) return <div className="tx-loading" role="status"><span/>Cargando tu aspecto.</div>;
  if ((!draft || error) && !edit) return <section className="tx-panel"><ErrorBox message={error || "No se pudo cargar tu aspecto."}/><Button onClick={refresh} disabled={busy}>Reintentar</Button></section>;
  const outdated=conflict || (edit && edit.version!==version);
  return <div className="look-editor">
    <Intro eyebrow="Mi cuenta" title="Apariencia"/>
    <div className="look-layout">
      <div className="look-controls">
        <nav className="look-tabs" id="appearance-controls" aria-label="Opciones de apariencia">
          {sections.map(([key,label])=><button type="button" key={key} aria-current={section===key?"page":undefined} disabled={busy} onClick={()=>setSection(key)}>{label}</button>)}
          <a className="look-tab-preview" href="#appearance-preview" aria-label="Ver vista previa" title="Ver vista previa"><Icon name="layers" size={17}/></a>
        </nav>
        <fieldset className="look-fields" disabled={busy}><legend className="look-sr">Personalizar mi aspecto</legend>
          {section==="visual" && <VisualChoices draft={draft} photo={photo} change={change} setPhoto={choosePhoto} onPreparing={setPreparing}/>}
          {section==="home" && <HomeChoices draft={draft} change={change} procedures={procedures}/>}
          {section==="badges" && <BadgeChoices draft={draft} change={change} awards={getEarnedBadges(person)}/>}
        </fieldset>
        <div className="look-footer">
          {outdated && <div role="status" className="look-conflict"><p>Hay una versión más reciente de tu aspecto en el campus.</p>
            <Button variant="light" onClick={refresh} disabled={busy}>Recargar la versión guardada</Button></div>}
          {failure && <ErrorBox message={failure}/>}
          <div className="look-actions">
            <Button disabled={!changed || busy || outdated} onClick={()=>commit(false)}>{action.busy?"Guardando…":"Guardar mi aspecto"}</Button>
            {changed && <Button variant="light" disabled={busy} onClick={()=>{discard();notice("Cambios descartados");}}>Cancelar cambios</Button>}
          </div>
          <button type="button" className="tx-link look-reset" disabled={busy || outdated} onClick={()=>setConfirmReset(true)}>Volver al estilo TQ</button>
        </div>
      </div>
      <AppearancePreview preferences={draft} customCover={photo} profileImage={profileImage} person={person} procedures={procedures} showAwards={section==="badges"}/>
    </div>
    {confirmReset && <Modal title="Volver al estilo TQ" onClose={()=>{if(!busy)setConfirmReset(false);}}>
      <p>Se restaurará el diseño inicial de tu cuenta y se quitarán tu portada personal, tus accesos rápidos y la selección de insignias. Conservarás las insignias que has conseguido.</p>
      <div className="tx-form-actions"><Button variant="light" disabled={busy} onClick={()=>setConfirmReset(false)}>Cancelar</Button>
        <Button disabled={busy} onClick={()=>commit(true)}>Restaurar aspecto</Button></div>
    </Modal>}
  </div>;
}
