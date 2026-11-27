"use client";

import {useState} from "react";
import Link from "next/link";
import {Icon, Status, txHref} from "./ui";

export const assignmentLabels={pending:"Pendiente de convocatoria",scheduled:"Con convocatoria",credited:"Acreditada",renew:"Por renovar",review:"Revisar fecha de acreditación"};

export function AssignedCourses({data,person}) {
  if (!person) return null;
  const assigned=data.assignments?.[person.id];
  if (!assigned?.length) return null;
  const courses=new Map(data.courses.map(c=>[c.id,c]));
  const credited=assigned.filter(item=>item.status==="credited").length;
  return <section className="tx-panel mg-path">
    <div className="tx-section-head"><div><span className="tx-kicker">{[person.position,person.level].filter(Boolean).join(" · ")}</span><h2>Formación asignada</h2></div>
      <Status>{credited} de {assigned.length} acreditadas</Status></div>
    {[...new Set(assigned.map(row=>row.block))].map(block=><div key={block}>
      <h3>{block==="N1" || block==="N2" ? "Requisitos de "+block : block}</h3>
      {assigned.filter(row=>row.block===block).map(row=>{
        const course=courses.get(row.courseId);
        return <Link className="tx-list-row" key={row.code} href={row.status==="scheduled" ? txHref("convocatorias/"+row.editionId) : txHref("catalogo/"+row.courseId)}>
          <span><b>{course?.title || row.code}</b><small>{row.code}</small></span>
          <Status tone={row.status==="credited"?"success":""}>{assignmentLabels[row.status]}</Status><Icon name="chevron"/>
        </Link>;
      })}
    </div>)}
  </section>;
}

export function PositionPlan({data,admin}) {
  const jobs=data.careerPlan?.jobs || [];
  const [selected,setSelected]=useState("");
  const job=jobs.find(j=>j.id===selected) || jobs[0];
  if (!job) return null;
  const courses=new Map(data.courses.map(c=>[c.code,c]));
  return <section className="tx-panel mg-path">
    <div className="tx-section-head"><div><span className="tx-kicker">Plan de carrera</span><h2>{admin?"Requisitos por puesto":job.title}</h2></div></div>
    {admin && <label className="people-field"><span>Puesto</span><select value={job.id} onChange={event=>setSelected(event.target.value)}>
      {jobs.map(j=><option key={j.id} value={j.id}>{j.id} · {j.title}</option>)}</select></label>}
    {job.id==="P02" && <p>Manager de Zona I da paso a Manager de Zona II a los 12 meses. Los requisitos de N2 se aplican en la etapa II tras el reconocimiento de N1.</p>}
    {admin && <details><summary>Obligatorias comunes</summary>{data.careerPlan.common.filter(c=>c.code!=="OBL-005" || job.antiLaundering).map(c=><p key={c.code}><b>{c.code} · {courses.get(c.code)?.title}</b><br/>{c.audience} · {c.renewal}</p>)}</details>}
    {job.blocks.map(block=><details key={block.title}>
      <summary>{block.title} · {block.requirements.length} requisitos</summary>
      {block.requirements.map((r,i)=>{
        if (r.qualification) return <p key={i}><b>Titulación o experiencia equivalente</b><br/>{r.qualification}</p>;
        const c=courses.get(r.code);
        const entry={automatic:"Asignación por nivel",prior:"Ya incluida en N1",request:"Solicitada o recomendada"}[r.entry];
        return c && <Link key={i} className="tx-list-row" href={txHref("catalogo/"+c.id)}>
          <span><b>{c.title}</b><small>{r.code} · {entry}</small></span><Icon name="chevron"/></Link>;
      })}
      {block.skills.length>0 && <><h3>Conocimientos y competencias</h3><ul>{block.skills.map((s,i)=><li key={i}>{s.title}</li>)}</ul></>}
    </details>)}
  </section>;
}
