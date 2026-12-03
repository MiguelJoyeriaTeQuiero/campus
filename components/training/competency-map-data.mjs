const dayInCanaries=new Intl.DateTimeFormat("sv-SE",{timeZone:"Atlantic/Canary"});
const dateInCanaries=new Intl.DateTimeFormat("es-ES",{dateStyle:"medium",timeZone:"Atlantic/Canary"});
const monthInCanaries=new Intl.DateTimeFormat("es-ES",{month:"long",year:"numeric",timeZone:"Atlantic/Canary"});
const labelsForActivity={
  turno:"Simulación de puesto",
  ensayo:"Ensayo de equipo",
  apoyo:"Refuerzo",
  novedades:"Actualización de curso"
};
const iconsForActivity={turno:"personas",ensayo:"camino",apoyo:"checklist",novedades:"layers"};
const trackFor=route=>route?.split(/[/?#]/,1)[0];
function formatDate(date,precision) {
  if (!date || !Number.isFinite(Date.parse(date))) return "";
  if (precision===4) return date.slice(0,4);
  return (precision===7?monthInCanaries:dateInCanaries).format(new Date(date));
}

export function competencyNodes(data,observations=[],activities=[],today=dayInCanaries.format(new Date())) {
  const person=data?.me;
  if (!person) return [];
  const courses=new Map(data.courses.map(course=>[course.id,course]));
  const editions=new Map(data.editions.map(edition=>[edition.id,edition]));
  const roleCourses=data.assignments?.[person.id] || [];
  const nodes=new Map();
  function forCourse(id) {
    const course=courses.get(id);
    if (!course) return null;
    if (!nodes.has(id)) nodes.set(id,{
      id:"course:"+id,title:course.title,area:course.department,icon:"catalogo",
      evidence:[],next:{label:"Ver el curso",route:"catalogo/"+encodeURIComponent(id)}
    });
    return nodes.get(id);
  }
  for (const pathway of data.pathways || []) {
    for (const courseId of pathway.courseIds) forCourse(courseId);
  }
  for (const assignment of roleCourses) {
    const node=forCourse(assignment.courseId);
    if (!node) continue;
    if (assignment.status==="scheduled" && assignment.editionId) {
      node.next={label:"Ver mi convocatoria",route:"convocatorias/"+encodeURIComponent(assignment.editionId)};
    } else if (assignment.status==="renew") node.next.label="Consultar la renovación";
  }
  for (const entry of data.enrollments.filter(row=>row.personId===person.id)) {
    const node=forCourse(entry.courseId);
    if (!node) continue;
    const edition=editions.get(entry.editionId);
    const entryRoute=edition?"convocatorias/"+encodeURIComponent(edition.id):"catalogo/"+encodeURIComponent(entry.courseId);
    if (entry.accredited) {
      const expired=entry.expiresOn && entry.expiresOn<today;
      const expiry=formatDate(entry.expiresOn,edition?.endPrecision);
      const creditDate=formatDate(entry.accreditedOn,entry.accreditedOn===edition?.endDate?edition?.endPrecision:undefined);
      node.evidence.push({type:expired?"Acreditación caducada":"Acreditación de curso",
        label:edition?.title || node.title,
        detail:[creditDate,expiry && (expired?"Vencimiento ":"Vigencia hasta ")+expiry,entry.evidence].filter(Boolean).join(" · "),
        route:entryRoute});
    }
    if (courses.get(entry.courseId).hasPractice) {
      node.next={label:"Abrir mi cuaderno de práctica",route:"practica/"+encodeURIComponent(entry.courseId)};
    }
  }
  for (const assignment of observations.filter(row=>row.personId===person.id)) {
    const node=forCourse(assignment.courseId);
    if (!node) continue;
    const route="validaciones?inscripcion="+encodeURIComponent(assignment.enrollmentId);
    for (const review of [...assignment.reviews].reverse()) {
      const date=formatDate(review.createdAt);
      node.evidence.push({type:review.status==="validated"?"Práctica validada en tienda":"Observación con apoyo",
        label:assignment.editionTitle || node.title,
        detail:[review.reviewerName,date,review.note].filter(Boolean).join(" · "),route});
    }
    if (assignment.status!=="validated") {
      node.next={label:assignment.status==="support"?"Revisar los pasos que necesitan apoyo":"Preparar mi observación en tienda",route};
    }
  }
  const activityNodes=activities.map(node=>{
    const track=trackFor(node.evidence[0]?.route || node.next?.route);
    return {...node,area:labelsForActivity[track] || "Actividad del campus",icon:iconsForActivity[track] || "camino",
      evidence:node.evidence.map(item=>({...item,type:item.type || labelsForActivity[trackFor(item.route)] || "Actividad del campus"}))};
  });
  const courseNodes=[...nodes.values()].sort((a,b)=>a.title.localeCompare(b.title,"es"));
  return [...activityNodes,...courseNodes].sort((a,b)=>Number(Boolean(b.evidence.length))-Number(Boolean(a.evidence.length)));
}
