'use strict';

const {campusWebRequest,readCommand}=require('./campus-web-request.cjs');
const {statusError}=require('./request-origin.cjs');
const {store}=require('./store.cjs');
const {inventory,stepBrief}=require('./team-rehearsal-case.cjs');

const section='team-rehearsals-v1';
const initial={rooms:[]};
const roles=inventory.roles;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const completed=room=>room.events.length===roles.length;
const seatOf=(room,actor)=>roles.find(role=>room.seats[role.id]?.id===actor.id);
const available=room=>roles.some(role=>!room.seats[role.id]);
const participant=actor=>({id:actor.id,name:actor.name || 'Participante'});

function roomSummary(room,actor) {
  const mySeat=seatOf(room,actor);
  const currentRole=roles[room.events.length]?.id;
  return {
    id:room.id,title:inventory.title,creatorName:room.creatorName,createdAt:room.createdAt,
    version:room.version,status:completed(room)?'completed':'open',step:room.events.length,
    myRole:mySeat?.id || null,myTurn:Boolean(currentRole && mySeat?.id===currentRole),
    roles:roles.map(role=>({id:role.id,label:role.label,occupied:Boolean(room.seats[role.id])})),
  };
}

function nextAction(rooms,actor) {
  const room=rooms.find(item=>!completed(item) && item.seats[roles[item.events.length].id]?.id===actor.id);
  if (!room) return null;
  const role=roles[room.events.length];
  return {title:'Es tu turno en Ensayo general',detail:role.label+' · '+inventory.title,route:'ensayo/'+room.id};
}

async function teamNextAction(db,actor) {
  if (!actor) return null;
  const state=await db.read(section,initial);
  return nextAction(state.rooms,actor);
}

async function teamEvidence(db,actor) {
  if (!actor) return [];
  const state=await db.read(section,initial);
  return state.rooms.filter(room=>completed(room) && seatOf(room,actor)).map(room=>{
    const role=seatOf(room,actor);
    const event=room.events.find(item=>item.roleId===role.id);
    return {id:room.id,skill:role.skill,title:inventory.title,detail:event.decision,route:'ensayo/'+room.id,date:event.date};
  });
}

function canOpen(room,actor) {
  return actor.role==='admin' || seatOf(room,actor) || (!completed(room) && available(room));
}

function roomDetail(room,actor) {
  if (!canOpen(room,actor)) throw statusError(403,'Este ensayo está reservado a su equipo.');
  const view=roomSummary(room,actor);
  if (view.myRole || actor.role==='admin') {
    view.roles=view.roles.map(role=>({...role,occupant:room.seats[role.id]?.name || null}));
  }
  if (completed(room)) return {...view,timeline:room.events};
  if (!view.myTurn) return view;
  const brief=stepBrief(view.step,room.events);
  const previous=room.events.at(-1);
  return {...view,turn:{
    received:brief.received,prompt:brief.prompt,options:brief.options.map(({id,label})=>({id,label})),
    incoming:previous ? {from:previous.roleLabel,message:previous.message,note:previous.note} : null
  }};
}

function ensureRoom(state,id) {
  const room=state.rooms.find(item=>item.id===id);
  if (!room) throw statusError(404,'No se ha encontrado ese ensayo.');
  return room;
}

function decide(room,actor,body,now) {
  const {step,choiceId,note=''}=body;
  const role=Number.isInteger(step) && roles[step];
  if (!role || typeof choiceId!=='string' || typeof note!=='string' || note.trim().length>260)
    throw statusError(400,'Revisa el turno, la decisión y la nota de relevo.');
  if (room.seats[role.id]?.id!==actor.id) throw statusError(403,'Esta decisión corresponde a otra persona.');
  const previousEvent=room.events[step];
  if (previousEvent) {
    if (previousEvent.choiceId===choiceId && previousEvent.note===note.trim()) return;
    throw statusError(409,'Tu decisión ya se ha entregado.');
  }
  if (room.events.length!==step) throw statusError(409,'Aún no ha llegado tu turno.');
  const brief=stepBrief(step,room.events);
  const choice=brief.options.find(option=>option.id===choiceId);
  if (!choice) throw statusError(400,'Selecciona una de las decisiones disponibles.');
  const previous=room.events.at(-1);
  room.events.push({
    roleId:role.id,roleLabel:role.label,actorName:room.seats[role.id].name,date:now,
    received:brief.received,incoming:previous?{from:previous.roleLabel,message:previous.message,note:previous.note}:null,
    choiceId,decision:choice.label,message:choice.message,note:note.trim(),effect:choice.effect
  });
  room.version++;
}

function teamRehearsalRequest(request,db=store,clock=Date.now) {
  return campusWebRequest(request,db,async actor=>{
    if (!actor) throw statusError(401,'Inicia sesión para participar en el ensayo.');
    if (!['admin','employee'].includes(actor.role)) throw statusError(403,'Tu cuenta no tiene acceso a los ensayos.');
    if (request.method==='GET') {
      const state=await db.read(section,initial);
      const id=new URL(request.url).searchParams.get('id');
      if (id!==null) return {accountId:actor.id,room:roomDetail(ensureRoom(state,id),actor)};
      return {
        accountId:actor.id,scenario:{title:inventory.title,introduction:inventory.introduction,roles},
        rooms:state.rooms.filter(room=>canOpen(room,actor)).map(room=>roomSummary(room,actor)),
        nextAction:nextAction(state.rooms,actor)
      };
    }
    if (request.method!=='POST') throw statusError(405,'Método no disponible.');
    const body=await readCommand(request,4096);
    if (body?.accountId!==actor.id) throw statusError(403,'La cuenta ha cambiado. Abre otra vez el ensayo.');
    if (typeof body.id!=='string' || !uuid.test(body.id)) throw statusError(400,'Identificador de ensayo no válido.');
    const now=new Date(clock()).toISOString();
    return db.update(section,initial,state=>{
      let room;
      if (body.action==='create') {
        room=state.rooms.find(item=>item.id===body.id);
        if (room && room.creatorId!==actor.id) throw statusError(409,'Ese identificador de ensayo ya está en uso.');
        if (!room) {
          room={id:body.id,caseId:inventory.id,creatorId:actor.id,creatorName:participant(actor).name,
            createdAt:now,version:1,seats:{tienda:participant(actor)},events:[]};
          state.rooms.unshift(room);
        }
      } else {
        room=ensureRoom(state,body.id);
        if (body.action==='decide') {
          decide(room,actor,body,now);
        } else if (body.action==='join') {
          const role=roles.find(item=>item.id===body.roleId);
          if (!role) throw statusError(400,'Elige un puesto del ensayo.');
          if (room.seats[role.id]?.id!==actor.id) {
            if (completed(room) || room.seats[role.id] || seatOf(room,actor))
              throw statusError(409,'Ese puesto ya está ocupado o ya tienes otro en este ensayo.');
            room.seats[role.id]=participant(actor);
            room.version++;
          }
        } else if (body.action==='leave') {
          const role=roles.find(item=>item.id===body.roleId);
          if (!role || room.seats[role.id]?.id!==actor.id) throw statusError(409,'Ya no ocupas ese puesto.');
          if (room.events.some(event=>event.roleId===role.id)) throw statusError(409,'Ya has entregado tu decisión en ese puesto.');
          delete room.seats[role.id];
          room.version++;
        } else throw statusError(400,'Acción de ensayo desconocida.');
      }
      return {accountId:actor.id,room:roomDetail(room,actor)};
    });
  });
}

module.exports={teamRehearsalRequest,teamNextAction,teamEvidence};
