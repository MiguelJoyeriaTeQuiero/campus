"use client";

import Link from "next/link";
import {useRef,useState} from "react";
import {newRequestId} from "../request-id";
import {Button,ErrorBox,Field,Modal,useAction} from "./ui";

const calendar=new Intl.DateTimeFormat("sv-SE",{timeZone:"Atlantic/Canary",year:"numeric",month:"2-digit",day:"2-digit"});

function ReviewResource({courses,value,onChange}) {
  const selected=courses.find(course=>course.id===value.courseId);
  const materials=(selected?.materials || []).filter(material=>!material.hidden);
  return <div className="wk-resource">
    <Field label="Curso de repaso"><select value={value.courseId || ""} onChange={event=>onChange({courseId:event.target.value,materialId:""})}>
      <option value="">Sin curso vinculado</option>
      {courses.map(course=><option key={course.id} value={course.id}>{course.title}</option>)}
    </select></Field>
    {selected && (materials.length>0 || selected.contentUrl) && <Field label="Contenido de repaso"><select value={value.materialId || ""} onChange={event=>onChange({...value,materialId:event.target.value})}>
      <option value="">Ficha del curso</option>
      {selected.contentUrl && <option value="@principal">Material principal</option>}
      {materials.map(material=><option key={material.id} value={material.id}>{material.title}</option>)}
    </select></Field>}
  </div>;
}

export function ChallengeEditor({quizzes,courses,publish,onClose}) {
  const [quizId,setQuizId]=useState(""), [title,setTitle]=useState("");
  const [selected,setSelected]=useState([]), [resources,setResources]=useState({});
  const [startsOn,setStartsOn]=useState(()=>calendar.format(new Date()));
  const [endsOn,setEndsOn]=useState(()=>calendar.format(new Date(Date.now()+6*86400000)));
  const requestId=useRef(null);
  const action=useAction();
  const quiz=quizzes.find(item=>item.id===quizId);
  function chooseQuiz(id) {
    const next=quizzes.find(item=>item.id===id);
    setQuizId(id);setSelected(next?.questions.length===3?next.questions.map(q=>q.id):[]);setResources({});
    if (!title.trim() || title===quiz?.title) setTitle(next?.title || "");
  }
  function submit(event) {
    event.preventDefault();
    action.run(async()=>{
      if (!title.trim() || !quiz || selected.length!==3) throw Error("Escribe un título y selecciona tres preguntas.");
      if (!startsOn || !endsOn || endsOn<startsOn) throw Error("Revisa las fechas de apertura y cierre.");
      requestId.current ??=newRequestId();
      const questions=quiz.questions.filter(q=>selected.includes(q.id)).map(q=>({
        id:q.id,courseId:resources[q.id]?.courseId || null,materialId:resources[q.id]?.materialId || null
      }));
      await publish({id:requestId.current,quizId,title:title.trim(),startsOn,endsOn,questions});
    });
  }
  return <Modal title="Publicar un reto" onClose={()=>{if(!action.busy) onClose();}}>
    {!quizzes.length ? <div className="tx-stack"><p>Para publicar un reto necesitas un cuestionario con al menos tres preguntas.</p><Link className="tx-button" href="/directo/editar/nuevo">Crear cuestionario</Link></div> :
      <form className="tx-stack" onSubmit={submit}>
        <fieldset className="wk-fields" disabled={action.busy}>
          <Field label="Cuestionario de TQ en directo"><select required value={quizId} onChange={event=>chooseQuiz(event.target.value)}>
            <option value="">Elige un cuestionario</option>{quizzes.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}
          </select></Field>
          <Field label="Título del reto"><input required maxLength={140} value={title} onChange={e=>setTitle(e.target.value)}/></Field>
          <div className="wk-dates"><Field label="Primer día"><input required type="date" value={startsOn} onChange={e=>setStartsOn(e.target.value)}/></Field>
            <Field label="Último día"><input required type="date" min={startsOn} value={endsOn} onChange={e=>setEndsOn(e.target.value)}/></Field></div>
          <small className="tx-quiet">El último día se puede participar hasta medianoche, hora canaria.</small>
          {quiz && <fieldset className="wk-question-picker"><legend>Preguntas del reto · {selected.length} de 3</legend>
            {quiz.questions.map(q=><div key={q.id}>
              <label className="wk-check"><input type="checkbox" checked={selected.includes(q.id)} disabled={!selected.includes(q.id) && selected.length===3}
                onChange={e=>setSelected(e.target.checked?[...selected,q.id]:selected.filter(id=>id!==q.id))}/><b>{q.text}</b></label>
              {selected.includes(q.id) && <ReviewResource courses={courses} value={resources[q.id] || {}} onChange={value=>setResources({...resources,[q.id]:value})}/>}
            </div>)}
          </fieldset>}
        </fieldset>
        <ErrorBox message={action.error}/>
        <div className="tx-form-actions"><Button variant="light" onClick={onClose} disabled={action.busy}>Cancelar</Button><Button type="submit" disabled={action.busy || selected.length!==3}>Publicar reto</Button></div>
      </form>}
  </Modal>;
}
