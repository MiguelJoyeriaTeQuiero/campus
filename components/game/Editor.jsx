'use client';

import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import './editor.css';
import {api, Header, Icon, letters, Loading, Note, Shape} from './shared';

const blankQuestion=()=>({key:globalThis.crypto?.randomUUID?.()||String(Math.random()),text:'',options:['','','',''],correctIndex:0,seconds:20,explanation:''});
function editable(q){return {...q,key:q.id||String(Math.random()),options:[...q.options]};}
function validate(title,questions){
  if(!title.trim())return {error:'Escribe el nombre del cuestionario.'};
  if(!questions.length)return {error:'Añade al menos una pregunta.'};
  for(let i=0;i<questions.length;i++){
    const q=questions[i],prefix='Pregunta '+(i+1)+'. ';
    if(!q.text.trim())return {index:i,error:prefix+'Escribe el enunciado.'};
    if(q.options.some(o=>!o.trim()))return {index:i,error:prefix+'Escribe todas las respuestas o elimina las que sobren.'};
    if(new Set(q.options.map(o=>o.trim().toLocaleLowerCase('es'))).size!==q.options.length)return {index:i,error:prefix+'Cada respuesta debe ser diferente.'};
    if(!Number.isInteger(q.seconds)||q.seconds<5||q.seconds>120)return {index:i,error:prefix+'El tiempo debe estar entre 5 y 120 segundos.'};
  }
  return null;
}
export default function Editor({id}){
  const router=useRouter(), [title,setTitle]=useState(''),[description,setDescription]=useState(''),[questions,setQuestions]=useState([]);
  const [active,setActive]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
  const [dirty,setDirty]=useState(false),[showDiscard,setShowDiscard]=useState(false),[loadError,setLoadError]=useState(false),[retry,setRetry]=useState(0);
  const titleRef=useRef(null);
  useEffect(()=>{
    const c=new AbortController();setLoading(true);setError('');setLoadError(false);
    if(id==='nuevo'){setQuestions([blankQuestion()]);setLoading(false);return;}
    api('game/quizzes',{signal:c.signal}).then(({quizzes})=>{
      const q=quizzes.find(q=>q.id===id);if(!q)throw Error('El cuestionario no está disponible.');
      setTitle(q.title);setDescription(q.description||'');setQuestions(q.questions.map(editable));setLoading(false);
    }).catch(e=>{if(e.name!=='AbortError'){setLoadError(true);setError(e.message);setLoading(false)}});
    return ()=>c.abort();
  },[id,retry]);
  useEffect(()=>{
    if(!dirty)return;
    const guard=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',guard);return ()=>window.removeEventListener('beforeunload',guard);
  },[dirty]);
  function change(fn){fn();setDirty(true);setError('');}
  function patch(obj){change(()=>setQuestions(qs=>qs.map((q,i)=>i===active?{...q,...obj}:q)));}
  function append(q){if(questions.length>=50)return;change(()=>setQuestions([...questions,q]));setActive(questions.length);}
  function shift(delta){
    const to=active+delta;if(to<0||to>=questions.length)return;
    const items=[...questions];[items[to],items[active]]=[items[active],items[to]];change(()=>setQuestions(items));setActive(to);
  }
  function remove(){
    if(questions.length<=1)return;
    change(()=>setQuestions(questions.filter((_,i)=>i!==active)));setActive(Math.max(0,active-1));
  }
  function goBack(){if(dirty)setShowDiscard(true);else router.push('/directo');}
  async function save(){
    if(saving)return;
    const warning=validate(title,questions);
    if(warning){setError(warning.error);if(warning.index!==undefined)setActive(warning.index);else titleRef.current?.focus();return;}
    setSaving(true);setError('');
    const payload={title:title.trim(),description:description.trim(),questions:questions.map(q=>({...q,key:undefined,text:q.text.trim(),options:q.options.map(a=>a.trim())}))};
    try{await api('game/quizzes'+(id==='nuevo'?'':'/'+encodeURIComponent(id)),{method:id==='nuevo'?'POST':'PUT',data:payload});setDirty(false);router.push('/directo');}
    catch(e){setError(e.message);}finally{setSaving(false);}
  }
  const q=questions[active];
  return <><Header home="/directo" onHome={goBack}><button className="g-link-btn" onClick={goBack}><Icon name="back" size={16}/> Biblioteca</button></Header><main className="g-container g-editor">
    <div className="g-editor-head"><div><h1>{id==='nuevo'?'Crear cuestionario':'Editar cuestionario'}</h1></div><button className="g-btn" disabled={saving||loading||loadError} onClick={save}>{saving?'Guardando…':'Guardar cuestionario'} <Icon name="check"/></button></div>
    <Note>{error}</Note>{showDiscard&&<div className="g-discard"><span>Hay cambios sin guardar.</span><button className="g-link-btn" onClick={()=>setShowDiscard(false)}>Seguir editando</button><button className="g-btn g-ghost" onClick={()=>{setDirty(false);router.push('/directo')}}>Salir sin guardar</button></div>}
    {loading?<Loading/>:loadError?<button className="g-btn g-ghost" onClick={()=>setRetry(n=>n+1)}>Volver a intentar</button>:<>
    <section className="g-card g-metadata"><label className="g-field">Nombre del cuestionario<input ref={titleRef} value={title} onChange={e=>change(()=>setTitle(e.target.value))} placeholder="Ej. La atención en mostrador" maxLength={100} required/></label><label className="g-field">Descripción <small>Opcional</small><input value={description} onChange={e=>change(()=>setDescription(e.target.value))} placeholder="Qué practicará el equipo" maxLength={500}/></label></section>
    <div className="g-edit-grid"><aside className="g-card g-question-index"><h2>Preguntas <span>{questions.length}</span></h2><ol>{questions.map((question,i)=><li key={question.key}><button className={i===active?'g-active':''} aria-current={i===active?'step':undefined} onClick={()=>setActive(i)}><b>{String(i+1).padStart(2,'0')}</b><span>{question.text||'Nueva pregunta'}</span></button></li>)}</ol><button className="g-btn g-ghost g-wide" disabled={questions.length>=50} onClick={()=>append(blankQuestion())}><Icon name="plus" size={16}/> Añadir pregunta</button></aside>
    {q&&<section className="g-card g-qeditor"><div className="g-edit-bar"><p className="g-kicker">Pregunta {active+1} de {questions.length}</p><div className="g-tool-row">
      {[[<Icon key="u" name="up"/>,'Subir pregunta',()=>shift(-1),active===0],[<Icon key="d" name="down"/>,'Bajar pregunta',()=>shift(1),active===questions.length-1],[<Icon key="c" name="copy"/>,'Duplicar pregunta',()=>append({...q,id:undefined,key:blankQuestion().key,options:[...q.options]}),questions.length>=50],[<Icon key="t" name="trash"/>,'Eliminar pregunta',remove,questions.length<=1]].map(([icon,label,fn,disabled])=><button type="button" key={label} disabled={disabled} className="g-icon-btn" aria-label={label} title={label} onClick={fn}>{icon}</button>)}</div></div>
      <label className="g-field g-question-text">Enunciado<textarea value={q.text} rows={2} placeholder="Escribe lo que quieres preguntar al equipo" maxLength={240} onChange={e=>patch({text:e.target.value})}/></label>
      <fieldset className="g-answers-edit"><legend>Respuestas</legend><p>Selecciona la respuesta correcta.</p>{q.options.map((v,i)=><div className={'g-edit-answer g-theme-'+i+(q.correctIndex===i?' g-answer-selected':'')} key={i}><span className={'g-answer-icon g-color-'+i}><Shape index={i}/></span><input aria-label={'Texto de respuesta '+letters[i]} value={v} placeholder={'Respuesta '+letters[i]} onChange={e=>patch({options:q.options.map((a,n)=>n===i?e.target.value:a)})} maxLength={110}/><label title="Respuesta correcta" className="g-answer-radio"><input type="radio" name="correct-answer" aria-label={'Marcar '+letters[i]+' como correcta'} checked={q.correctIndex===i} onChange={()=>patch({correctIndex:i})}/></label>
        {q.options.length>2&&<button className="g-icon-btn" aria-label={'Eliminar respuesta '+letters[i]} title="Eliminar respuesta" onClick={()=>patch({options:q.options.filter((_,n)=>n!==i),correctIndex:q.correctIndex===i?0:q.correctIndex>i?q.correctIndex-1:q.correctIndex})}><Icon name="x" size={15}/></button>}</div>)}
        {q.options.length<4&&<button className="g-link-btn" onClick={()=>patch({options:[...q.options,'']})}><Icon name="plus" size={16}/> Añadir respuesta</button>}</fieldset>
      <div className="g-question-options"><label className="g-field">Tiempo de respuesta<div className="g-unit-input"><input type="number" min={5} max={120} value={q.seconds} onChange={e=>patch({seconds:e.target.value===''?'':Number(e.target.value)})}/><span>s</span></div></label><label className="g-field">Explicación al revelar <small>Opcional</small><input value={q.explanation||''} maxLength={350} onChange={e=>patch({explanation:e.target.value})} placeholder="Por qué esta respuesta es correcta"/></label></div>
    </section>}</div></>}
  </main></>;
}



