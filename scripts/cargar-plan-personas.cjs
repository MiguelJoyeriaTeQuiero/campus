'use strict';

const path=require('node:path');
const root=path.resolve(__dirname,'..');
require('@next/env').loadEnvConfig(root);
const {store}=require('../server/store.cjs');
const {installCareerPlan}=require('../server/install-career-plan.cjs');

async function main() {
  const initial={people:[],courses:[],editions:[],enrollments:[],requests:[],pathways:[]};
  const changed=await store.update('training',initial,state=>installCareerPlan(state));
  console.log(changed ? 'Plan de Personas incorporado.' : 'Esta versión del plan ya estaba incorporada.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
