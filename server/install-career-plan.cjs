'use strict';

const source = require('./catalogo-personas.json');
const formerCodes = {
  'DEMO-FIN-BI':'CON-026', 'DEMO-FIN-CIERRE-AV':'CON-013',
  'DEMO-FIN-IMPUESTOS':'CON-027', 'DEMO-FIN-PROCESOS':'CON-029'
};

function installCareerPlan(state) {
  if (state.careerPlan?.version===source.version) return false;
  if (state.careerPlan) throw Error('Este campus ya utiliza otra versión del plan de Personas.');
  const byCode = new Map();
  for (const c of state.courses) {
    const code = c.id==='cierres' && c.code==='CON-010' ? 'CON-009' : formerCodes[c.code] || c.code;
    if (byCode.has(code)) throw Error('Hay dos cursos para el código ' + code);
    byCode.set(code,c);
  }
  const ids = new Set(state.courses.map(c=>c.id));
  const official = new Set(source.courses.map(c=>c.code));
  for (const item of source.courses) {
    let course = byCode.get(item.code);
    if (!course) {
      const id='oficial-'+item.code.toLowerCase();
      if (ids.has(id)) throw Error('Identificador de curso ocupado: '+id);
      ids.add(id);
      course={id,code:item.code,title:item.title,active:true,hours:null,modality:'',accreditation:null,
        minAttendance:null,validityMonths:null,description:'',contentUrl:'',practiceKey:''};
      state.courses.push(course);
    }
    if (course.code!==item.code) course.previousCode=course.code;
    if (course.title!==item.title) course.previousTitle=course.title;
    Object.assign(course,{code:item.code,title:item.title,department:item.family,official:true,
      audience:item.scope,provider:item.provider});
    if (item.validityMonths!=null) course.validityMonths=item.validityMonths;
  }
  for (const course of state.courses) {
    if (course.code.startsWith('DEMO-') && !official.has(course.code)) {
      course.active=false;
      course.legacy=true;
    }
  }
  for (const job of source.jobs) for (const block of job.blocks) for (const requirement of block.requirements) {
    if (requirement.code && !official.has(requirement.code)) throw Error('Referencia desconocida: '+requirement.code);
  }
  state.careerPlan={version:source.version,jobs:source.jobs,common:source.common};
  return true;
}
module.exports = {installCareerPlan};
