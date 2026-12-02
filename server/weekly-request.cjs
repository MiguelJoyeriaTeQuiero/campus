'use strict';

const {randomUUID}=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {visibleCourses}=require('./training.cjs');
const {handleGame,starterQuizzes}=require('./game.cjs');
const {canaryToday,offsetDate}=require('./demo-training.cjs');
const {materialHref}=require('./material-links.cjs');
const {store}=require('./store.cjs');

const section='weekly-challenges';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const empty=()=>({challenges:[],attempts:[]});
const statusOn=(challenge,today)=>today<challenge.startsOn?'scheduled':today>challenge.endsOn?'closed':'open';

function day(value) {
  if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw statusError(400,'Selecciona una fecha válida.');
  const date=new Date(value+'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==value) throw statusError(400,'Selecciona una fecha válida.');
  return value;
}

function publication(body) {
  const title=typeof body.title==='string' ? body.title.trim().normalize('NFC') : '';
  if (!title || title.length>140 || typeof body.quizId!=='string') throw statusError(400,'Indica un título y un cuestionario.');
  const startsOn=day(body.startsOn), endsOn=day(body.endsOn);
  if (endsOn<startsOn) throw statusError(400,'El cierre debe ser igual o posterior a la apertura.');
  const id=body.id ?? randomUUID();
  if (typeof id!=='string' || !uuid.test(id)) throw statusError(400,'El identificador del reto no es válido.');
  if (!Array.isArray(body.questions) || body.questions.length!==3) throw statusError(400,'Elige tres preguntas distintas.');
  const seen=new Set();
  const questions=body.questions.map(item=>{
    if (typeof item?.id!=='string' || seen.has(item.id)) throw statusError(400,'Elige tres preguntas distintas.');
    seen.add(item.id);
    const courseId=item.courseId ?? null, materialId=item.materialId ?? null;
    if ((courseId!==null && (typeof courseId!=='string' || !courseId)) ||
        (materialId!==null && (!courseId || typeof materialId!=='string' || !materialId))) throw statusError(400,'Revisa el material de repaso.');
    return {id:item.id,courseId,materialId};
  });
  return {id: id.toLowerCase(),title,quizId:body.quizId,startsOn,endsOn,questions};
}

function refAvailable(course,id) {
  return id==='@principal' ? Boolean(materialHref(course.contentUrl)) : course.materials?.some(item=>item.id===id && !item.hidden);
}

function freezeChallenge(spec,quiz,courses,owner) {
  const questions=spec.questions.map(({id,courseId,materialId})=>{
    const question=quiz.questions.find(q=>q.id===id);
    if (!question) throw statusError(400,'El cuestionario ha cambiado. Revisa las preguntas seleccionadas.');
    const course=courses.get(courseId);
    if (courseId && (!course || course.active===false || (materialId && !refAvailable(course,materialId)))) throw statusError(400,'Selecciona un repaso disponible en un curso activo.');
    return {id,text:question.text,options:[...question.options],correctIndex:question.correctIndex,explanation:question.explanation || '',
      courseId,materialId,source:materialId==='@principal'?course.contentUrl:null};
  });
  return {...spec,owner,questions};
}

function samePublication(challenge,spec,actor) {
  const {id,title,quizId,startsOn,endsOn,questions,owner}=challenge;
  const selection=questions.map(({id,courseId,materialId})=>({id,courseId,materialId}));
  return owner===actor.id && isDeepStrictEqual({id,title,quizId,startsOn,endsOn,questions:selection},spec);
}

async function readWeekly(campusStore,today) {
  const state=await campusStore.read(section,null);
  if (state) return state;
  if (process.env.TQ_DEMO!=='1') return empty();
  const quiz=starterQuizzes()[0];
  const spec={id:'demo-reto-mostrador',title:'Tres decisiones en el mostrador',quizId:quiz.id,startsOn:today,endsOn:offsetDate(today,6),
    questions:quiz.questions.slice(0,3).map(q=>({id:q.id,courseId:null,materialId:null}))};
  return campusStore.update(section,{challenges:[freezeChallenge(spec,quiz,new Map(),'demo')],attempts:[]},s=>s);
}

function present(challenge,attempts,actor,courses,today) {
  const {id,title,startsOn,endsOn,questions}=challenge;
  const status=statusOn(challenge,today), admin=actor.role==='admin';
  const mine=admin ? [] : attempts.find(a=>a.personId===actor.id)?.answers || [];
  const completed=mine.length===questions.length;
  const result={id,title,startsOn,endsOn,status,answeredCount:mine.length,completed,
    questions:questions.map(({id,text,options})=>({id,text,options}))};
  if (admin) {
    result.stats={participants:attempts.length,completed:attempts.filter(a=>a.answers.length===questions.length).length,
      questions:questions.map((q,i)=>({questionId:q.id,answered:attempts.filter(a=>a.answers.length>i).length,
        correct:attempts.filter(a=>a.answers[i]===q.correctIndex).length}))};
  } else if (completed || (status==='closed' && mine.length)) {
    result.score=questions.filter((q,i)=>mine[i]===q.correctIndex).length;
    result.review=questions.map((q,i)=>{
      const course=courses.get(q.courseId);
      const material=course && q.materialId && refAvailable(course,q.materialId) &&
        (q.materialId!=='@principal' || q.source===course.contentUrl);
      return {questionId:q.id,chosenIndex:mine[i] ?? null,correctIndex:q.correctIndex,explanation:q.explanation,
        courseId:course?.id ?? null,materialId:material?q.materialId:null};
    });
  }
  return result;
}

function participantIndex(challenge,answer,body) {
  const index=challenge.questions.findIndex(q=>q.id===body.questionId);
  if (index<0 || !Number.isInteger(body.optionIndex) || body.optionIndex<0 || body.optionIndex>=challenge.questions[index].options.length) {
    throw statusError(400,'Selecciona una respuesta de esta pregunta.');
  }
  if (index>answer.length) throw statusError(409,'Responde primero a la pregunta pendiente.');
  if (index<answer.length && answer[index]!==body.optionIndex) throw statusError(409,'Ya has enviado otra respuesta para esta pregunta.');
  return index;
}

function weeklyRequest(request,campusStore=store,clock=()=>new Date()) {
  return campusWebRequest(request,campusStore,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para ver los retos.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso al campus.');
    const method=request.method, admin=actor.role==='admin';
    if (!['GET','POST','PUT'].includes(method)) throw statusError(405,'Método no disponible.');
    if ((method==='POST' && !admin) || (method==='PUT' && admin)) throw statusError(403,'Esta acción corresponde a otro perfil.');
    const today=()=>canaryToday(clock());
    const courses=new Map((await visibleCourses(campusStore,actor)).map(c=>[c.id,c]));
    const state=await readWeekly(campusStore,today());
    const forActor=(s,c)=>present(c,s.attempts.filter(a=>a.challengeId===c.id),actor,courses,today());
    const library=async(id)=>handleGame({method:'GET',parts:id?['quizzes',id]:['quizzes'],actor,store:campusStore});
    if (method==='GET') {
      const challenges=state.challenges.filter(c=>admin || statusOn(c,today())!=='scheduled')
        .sort((a,b)=>b.startsOn.localeCompare(a.startsOn) || b.endsOn.localeCompare(a.endsOn))
        .map(c=>forActor(state,c));
      if (!admin) return {challenges};
      const {quizzes}=await library();
      return {challenges,quizzes:quizzes.filter(q=>q.questions.length>=3).map(q=>({id:q.id,title:q.title,questions:q.questions.map(({id,text})=>({id,text}))}))};
    }
    const body=await readCommand(request,16384);
    if (!body || typeof body!=='object' || Array.isArray(body)) throw statusError(400,'Los datos del reto no son válidos.');
    if (method==='POST') {
      const spec=publication(body);
      const duplicate=(s,existing)=>{
        if (!samePublication(existing,spec,actor)) throw statusError(409,'El identificador ya corresponde a otro reto.');
        return {challenge:forActor(s,existing)};
      };
      const prior=state.challenges.find(c=>c.id===spec.id);
      if (prior) return duplicate(state,prior);
      const {quiz}=await library(spec.quizId);
      const challenge=freezeChallenge(spec,quiz,courses,actor.id);
      return campusStore.update(section,empty(),s=>{
        const existing=s.challenges.find(c=>c.id===spec.id);
        if (existing) return duplicate(s,existing);
        if (spec.endsOn<today()) throw statusError(400,'No se puede publicar un reto cuyo plazo ha terminado.');
        s.challenges.push(challenge);
        return {challenge:forActor(s,challenge)};
      });
    }
    return campusStore.update(section,empty(),s=>{
      const challenge=s.challenges.find(c=>c.id===body.challengeId);
      const now=today();
      if (!challenge || statusOn(challenge,now)==='scheduled') throw statusError(404,'Reto no disponible.');
      let attempt=s.attempts.find(a=>a.challengeId===challenge.id && a.personId===actor.id);
      const answers=attempt?.answers || [];
      const index=participantIndex(challenge,answers,body);
      if (index===answers.length) {
        if (statusOn(challenge,now)!=='open') throw statusError(409,'El plazo para responder ha terminado.');
        if (!attempt) {attempt={challengeId:challenge.id,personId:actor.id,answers};s.attempts.push(attempt);}
        answers.push(body.optionIndex);
      }
      return {challenge:forActor(s,challenge)};
    });
  });
}
module.exports={weeklyRequest};
