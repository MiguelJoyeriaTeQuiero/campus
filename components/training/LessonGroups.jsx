"use client";

import {useId,useRef,useState} from "react";
import {Button,ErrorBox,Field,Icon,Modal,useAction} from "./ui";
import "./lesson-groups.css";

export function groupCourseLessons(entries,groups=[]) {
  const grouped=new Set();
  const sections=[];
  for (const group of groups) {
    const ids=new Set(group.ids);
    const items=entries.filter(item=>ids.has(item.id));
    if (!items.length) continue;
    items.forEach(item=>grouped.add(item.id));
    sections.push({title:group.title,entries:items});
  }
  const rest=entries.filter(item=>!grouped.has(item.id));
  if (rest.length) sections.push({title:sections.length?"Otros contenidos":"",entries:rest});
  return sections;
}

function LessonForm({course,entries,groups,onSave,onClose}) {
  const [draft,setDraft]=useState(()=>{
    const available=new Set(entries.map(entry=>entry.id));
    return groups.map((group,key)=>({...group,key,ids:group.ids.filter(id=>available.has(id))})).filter(group=>group.ids.length);
  });
  const nextKey=useRef(groups.length), namesId=useId();
  const action=useAction();
  const normalise=title=>title.trim().toLocaleLowerCase("es");
  function assign(id,title) {
    const newKey=nextKey.current++;
    setDraft(current=>{
      const source=current.find(group=>group.ids.includes(id));
      const target=title.trim() && current.find(group=>group!==source && normalise(group.title)===normalise(title));
      if (title.trim() && !target && source?.ids.length===1) {
        return current.map(group=>group===source?{...group,title}:group);
      }
      if (source?.title===title) return current;
      const updated=current.map(group=>{
        if (group===source) return {...group,ids:group.ids.filter(member=>member!==id)};
        if (group===target) return {...group,ids:[...group.ids,id]};
        return group;
      }).filter(group=>group.ids.length);
      if (title.trim() && !target) updated.push({key:newKey,title,ids:[id]});
      return updated;
    });
  }
  function move(key,step) {
    setDraft(current=>{
      const at=current.findIndex(group=>group.key===key), to=at+step;
      if (at<0 || to<0 || to>=current.length) return current;
      const reordered=current.slice();
      [reordered[to],reordered[at]]=[reordered[at],reordered[to]];
      return reordered;
    });
  }
  const save=()=>action.run(async()=>{
    const names=draft.map(group=>normalise(group.title));
    if (names.includes("")) throw Error("Escribe un nombre para cada lección.");
    if (new Set(names).size!==names.length) throw Error("Hay dos lecciones con el mismo nombre.");
    const next=draft.map(group=>({title:group.title.trim(),ids:group.ids}));
    const response=await fetch("/campus/aprendizaje/lecciones",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({courseId:course.id,groups:next,previous:groups})});
    const result=await response.json();
    if (!response.ok) throw Error(result.message || "No se pudieron guardar las lecciones.");
    onSave(result.groups);onClose();
  });
  return <Modal title="Organizar por lecciones" subtitle={course.title} onClose={()=>{if(!action.busy) onClose();}}>
    <form className="tx-stack" onSubmit={event=>{event.preventDefault();save();}}>
      <p className="tx-quiet">Asigna el mismo nombre de lección a los materiales que quieras agrupar. Deja el campo vacío para mantener un material independiente.</p>
      <datalist id={namesId}>{draft.map(group=><option key={group.key} value={group.title}/>)}</datalist>
      {entries.map(entry=><Field key={entry.id} label={entry.title}>
        <input aria-label={"Lección de "+entry.title} list={namesId} placeholder="Nombre de la lección" value={draft.find(group=>group.ids.includes(entry.id))?.title ?? ""} maxLength={100} disabled={action.busy}
          onChange={event=>assign(entry.id,event.target.value)} onBlur={event=>{
            const title=event.target.value.trim();
            if (title!==event.target.value) assign(entry.id,title);
          }}/>
      </Field>)}
      {draft.length>0 && <fieldset className="mg-group-order"><legend>Orden de las lecciones</legend>
        <ol>{draft.map((group,index)=><li key={group.key}>
          <label><span>{index+1}</span><input aria-label={"Nombre de la lección "+(index+1)} value={group.title}
            maxLength={100} disabled={action.busy} onChange={event=>{const title=event.target.value;
              setDraft(current=>current.map(g=>g.key===group.key?{...g,title}:g));
            }}/></label>
          <button type="button" className="tx-icon-button" disabled={action.busy || index===0}
            title="Subir lección" aria-label={"Subir lección "+group.title} onClick={()=>move(group.key,-1)}><Icon name="down" size={16}/></button>
          <button type="button" className="tx-icon-button" disabled={action.busy || index===draft.length-1}
            title="Bajar lección" aria-label={"Bajar lección "+group.title} onClick={()=>move(group.key,1)}><Icon name="down" size={16}/></button>
        </li>)}</ol>
      </fieldset>}
      <ErrorBox message={action.error}/>
      <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button><Button type="submit" disabled={action.busy}>Guardar lecciones</Button></div>
    </form>
  </Modal>;
}

export function LessonGroupsEditor(props) {
  const [editing,setEditing]=useState(false);
  return <><Button variant="light" icon="layers" onClick={()=>setEditing(true)}>Organizar por lecciones</Button>
    {editing && <LessonForm {...props} onClose={()=>setEditing(false)}/>}</>;
}
