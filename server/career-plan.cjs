'use strict';

const LEVELS = { adaptation: 'Adaptación', n1: 'N1 Consolidado', n2: 'N2 Experto' };
const MANAGER = 'P02';

function invalid(message) {
  throw Object.assign(new Error(message), {status:400, statusCode:400});
}

function daysAfter(raw, months) {
  if (!months) return null;
  const d = new Date(raw + 'T12:00:00Z');
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

function nextYear(date) {
  const year = Number(date.slice(0,4)) + 1;
  const monthDay = date.slice(4);
  return year + (monthDay === '-02-29' ? '-02-28' : monthDay);
}

function effectiveStage(person, day) {
  if (person.jobId !== MANAGER) return '';
  return person.managerStage === 'II' || (person.jobStartedOn && day >= nextYear(person.jobStartedOn)) ? 'II' : 'I';
}

function jobName(job, stage) {
  return job.id === MANAGER ? 'Manager de Zona ' + stage : job.title;
}

// Position and recognized level remain compatible with existing attendance selectors.
function setPosition(plan, person, patch, day) {
  if (!Object.hasOwn(patch,'jobId') && !person.jobId) return;
  const id = Object.hasOwn(patch,'jobId') ? patch.jobId : person.jobId;
  if (!id) {
    Object.assign(person,{jobId:'',careerLevel:'',managerStage:'',jobStartedOn:''});
    return;
  }
  const job = plan?.jobs.find(j=>j.id===id);
  if (!job) invalid('Selecciona un puesto del plan de Personas.');
  const changed = person.jobId !== id;
  const level = patch.careerLevel ?? (changed ? 'adaptation' : person.careerLevel);
  if (!Object.hasOwn(LEVELS,level)) invalid('Selecciona un nivel profesional válido.');
  const started = patch.jobStartedOn ?? (changed ? day : person.jobStartedOn);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(started || '') || !Number.isFinite(Date.parse(started)) ||
      new Date(started).toISOString().slice(0,10)!==started || started>day) invalid('Revisa la fecha de incorporación al puesto.');
  const stage = id===MANAGER ? (patch.managerStage ?? (changed ? 'I' : person.managerStage)) : '';
  if (id===MANAGER && !['I','II'].includes(stage)) invalid('Selecciona la etapa de Manager de Zona.');
  const systems = patch.systemAccess ?? person.systemAccess ?? false;
  if (typeof systems!=='boolean') invalid('Revisa el acceso a sistemas.');
  const updated = {jobId:id,careerLevel:level,jobStartedOn:started,managerStage:stage,systemAccess:systems};
  const effective = effectiveStage(updated,day);
  if (effective==='I' && level==='n2') invalid('Manager de Zona I no tiene nivel N2.');
  if (changed && person.jobId) person.riskReviewFrom = started;
  Object.assign(person,updated,{position:jobName(job,effective),level:LEVELS[level]});
}

function requirementsFor(plan, person, day) {
  if (!plan || !person.active) return [];
  const job = plan.jobs.find(j=>j.id===person.jobId);
  const common = plan.common.filter(c => (c.code!=='OBL-004' || person.systemAccess) && (c.code!=='OBL-005' || job?.antiLaundering));
  const items = new Map(common.map(c=>[c.code,{code:c.code,block:'Obligatorias comunes'}]));
  const stage = effectiveStage(person,day);
  for (const block of job?.blocks || []) {
    if (block.title!=='N1' && !(block.title==='N2' && person.careerLevel!=='adaptation' && stage!=='I')) continue;
    for (const r of block.requirements) {
      if (r.code && r.entry==='automatic' && !items.has(r.code)) items.set(r.code,{code:r.code,block:block.title});
    }
  }
  return [...items.values()];
}

function assignments(plan, person, courses, enrollments, editions, day) {
  const history = new Map();
  for (const row of enrollments) {
    if (row.personId!==person.id) continue;
    if (!history.has(row.courseId)) history.set(row.courseId,[]);
    history.get(row.courseId).push(row);
  }
  return requirementsFor(plan,person,day).map(item=>{
    const course = courses.get(item.code);
    if (!course) throw Error('Falta el curso del plan ' + item.code);
    const rows = history.get(course.id) || [];
    const credits=rows.filter(r=>r.accredited);
    const valid=credits.some(r=>{
      const expires=r.expiresOn || (r.accreditedOn && daysAfter(r.accreditedOn,course.validityMonths));
      if (course.validityMonths && !expires) return false;
      return (!expires || expires>=day) && (course.code!=='OBL-001' || !person.riskReviewFrom || r.accreditedOn>=person.riskReviewFrom);
    });
    const missingDate=credits.some(r=>course.validityMonths && !r.expiresOn && !r.accreditedOn);
    const open = rows.map(r=>editions.get(r.editionId)).find(e=>e && e.status!=='closed');
    const status = valid ? 'credited' : open ? 'scheduled' : missingDate ? 'review' : credits.length ? 'renew' : 'pending';
    return {...item,courseId:course.id,status,editionId:open?.id ?? null};
  });
}
module.exports = {daysAfter,LEVELS,jobName,setPosition,requirementsFor,assignments,effectiveStage};
