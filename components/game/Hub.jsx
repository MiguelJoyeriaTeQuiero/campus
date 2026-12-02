'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameInvitationProvider, GameInvitationInbox } from '../training/GameInvitations';
import { openGame } from './launch';
import { api, BoardArt, duration, Header, Icon, Loading, Note, phaseLabel } from './shared';

export function Invitations({ user }) {
  return <><Header campus/><main className="g-container g-invitations">
    <div className="g-section-head"><h1>Invitaciones a partidas</h1>
      <Link href="/campus/retos" className="g-btn g-ghost"><Icon name="flag" size={16}/> Retos por turnos</Link>
    </div>
    <GameInvitationProvider key={user.id} user={user}><GameInvitationInbox/></GameInvitationProvider>
  </main></>;
}
function QuizCard({quiz,index,busy,disabled,onLaunch}) {
  const seconds=quiz.questions.reduce((sum,q)=>sum+(Number(q.seconds)||0),0);
  return <article className="g-card g-quiz-card">
    <div aria-hidden="true" className={'g-quiz-art g-art-'+index%3}><i/><b/></div>
    <div className="g-quiz-body">
      <div className="g-quiz-toolbar">
        <div className="g-quiz-meta"><span><Icon name="layers" size={14}/>{quiz.questions.length} {quiz.questions.length===1?'pregunta':'preguntas'}</span>{seconds>0&&<span title="Tiempo total de respuesta"><Icon name="clock" size={14}/>{duration(seconds)}</span>}</div>
        <Link className="g-text-link g-edit-quiz" href={'/directo/editar/'+encodeURIComponent(quiz.id)}><Icon name="edit" size={14}/>Editar</Link>
      </div>
      <h3>{quiz.title}</h3>{quiz.description&&<p>{quiz.description}</p>}
      <div className="g-actions">
        <button className="g-btn g-compact" disabled={disabled} onClick={()=>onLaunch(quiz.id,false)}><Icon name="people" size={15}/>{busy?.quizId===quiz.id&&!busy.rehearsal?'Enviando…':'Invitar y presentar'}</button>
        <button className="g-btn g-ghost g-compact" disabled={disabled} onClick={()=>onLaunch(quiz.id,true)}><Icon name="play" size={14}/>{busy?.quizId===quiz.id&&busy.rehearsal?'Preparando…':'Probar en solitario'}</button>
      </div>
    </div>
  </article>;
}
export function Hub({user}){
  const router=useRouter();
  const launchPending=useRef(false);
  const [navigating,startTransition]=useTransition();
  const [tab,setTab]=useState('quizzes'),[quizzes,setQuizzes]=useState([]),[sessions,setSessions]=useState([]);
  const [error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(null),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(user?.role!=='admin')return;
    const c=new AbortController(); setLoading(true);setError('');
    Promise.all([api('game/quizzes',{signal:c.signal}),api('game/sessions',{signal:c.signal})]).then(([q,s])=>{setQuizzes(q.quizzes);setSessions(s.sessions);setLoading(false);}).catch(e=>{if(e.name!=='AbortError'){setError(e.message);setLoading(false);}});
    return ()=>c.abort();
  },[user?.id,user?.role,retry]);
  async function launch(quizId,rehearsal){
    if(launchPending.current||navigating)return;
    launchPending.current=true;
    setBusy({quizId,rehearsal});setError('');
    try {
      const session=await openGame({userId:user.id,quizId,rehearsal});
      const view=rehearsal?'ensayar':'presentar';
      startTransition(()=>router.push('/directo/'+view+'/'+encodeURIComponent(session.id)));
    } catch(e) {
      setError(e instanceof TypeError ? 'No se pudo conectar con el campus. Vuelve a intentarlo.' : e.message);
    } finally {
      setBusy(null);
      launchPending.current=false;
    }
  }
  return <><Header campus/>
    <main className="g-hub">
      <section className="g-hub-banner">
        <div className="g-container g-hub-intro">
          <div className="g-hub-copy"><h1>TQ <span>en directo.</span></h1><p>Invita al equipo a jugar o prueba las preguntas en un ensayo privado. Las partidas de equipo cuentan en los expedientes.</p>
              <div className="g-actions"><Link href="/directo/editar/nuevo" className="g-btn"><Icon name="plus" size={17}/>Crear cuestionario</Link>
                <Link href="/campus/retos" className="g-btn g-ghost"><Icon name="flag" size={16}/> Retos por turnos</Link>
              </div>
          </div>
          <BoardArt/>
        </div>
      </section>
      <div className="g-container g-library">
        <div className="g-library-heading"><h2>{tab==='quizzes'?'Biblioteca de preguntas':'Historial de partidas'}</h2>
          <nav className="g-tabs" aria-label="Contenido del concurso">
            <button aria-pressed={tab==='quizzes'} onClick={()=>setTab('quizzes')}>Cuestionarios</button>
            <button aria-pressed={tab==='sessions'} onClick={()=>setTab('sessions')}>Partidas</button>
          </nav>
        </div>
        <Note>{error}</Note>{error&&<button className="g-link-btn" onClick={()=>setRetry(n=>n+1)}>Volver a cargar</button>}
        {loading?<Loading/>:tab==='quizzes'?
          <section aria-label="Cuestionarios">{quizzes.length?<div className="g-quiz-grid">{quizzes.map((q,i)=><QuizCard key={q.id} quiz={q} index={i} busy={busy} disabled={Boolean(busy)||navigating} onLaunch={launch}/>)}</div>:<div className="g-card g-empty"><Icon name="layers" size={30}/><h3>Todavía no hay cuestionarios</h3><Link className="g-text-link" href="/directo/editar/nuevo">Crear cuestionario <Icon name="arrow" size={16}/></Link></div>}</section>
          :<section aria-label="Partidas presentadas">{!sessions.length?<div className="g-card g-empty"><Icon name="chart" size={30}/><h3>Todavía no hay partidas</h3><p>Aquí encontrarás las salas que presentes y sus resultados.</p></div>:<div className="g-card g-session-list">{sessions.map(s=><Link key={s.id} href={'/directo/presentar/'+encodeURIComponent(s.id)}><span className="g-list-icon"><Icon name={s.phase==='podium'?'award':'signal'}/></span><div><strong>{s.title}</strong><small>{new Date(s.createdAt).toLocaleDateString('es-ES')} · {s.players} {s.players===1?'participante':'participantes'}</small></div><span className="g-tag">{phaseLabel(s.phase)}</span><Icon name="arrow" size={17}/></Link>)}</div>}</section>}
      </div>
    </main></>;
}
