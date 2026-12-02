'use client';

import {Icon, letters, Shape} from './shared';
import './player-round.css';

export default function PlayerQuestion({s,remaining,busy,answer}) {
  const {question,me}=s;
  const revealed=s.phase==='reveal';
  const sent=me.answered;
  const selected=me.optionIndex;
  const canChoose=!revealed && !sent && remaining>0;
  let status='Elige tu respuesta';
  if (revealed) {
    if (selected==null) status='Sin respuesta';
    else status=selected===question.correctIndex?'¡Respuesta correcta!':'La correcta era la '+letters[question.correctIndex];
  } else if (sent) status='Respuesta enviada';
  else if (!remaining) status='Tiempo agotado';

  return <section className="g-player-round" aria-labelledby="g-player-prompt-title">
    <div className="g-player-context">
      <span className="g-playing-title"><Icon name="layers" size={16}/>{s.title}</span>
      <span><Icon name="people" size={16}/>{me.name}</span>
    </div>
    <div className="g-player-board">
      <header className="g-player-prompt">
        <div className="g-player-round-meta">
          <span>Pregunta <strong>{s.questionIndex+1}</strong> de {s.questionCount}</span>
          {!revealed && <span className={'g-player-clock'+(remaining<=5?' is-ending':'')} role="timer" aria-label={remaining+' segundos'}>
            <Icon name="clock" size={16}/><strong>{remaining} s</strong>
          </span>}
        </div>
        <h1 id="g-player-prompt-title">{question.text}</h1>
        {!revealed && <div className="g-player-countdown" aria-hidden="true"><i style={{width:remaining/question.seconds*100+'%'}}/></div>}
      </header>
      <div className="g-player-answers">
        <div className="g-player-answer-heading" role="status" aria-atomic="true">
          <h2>{status}</h2>
          {revealed && <span className="g-player-points">+{me.earned || 0} puntos</span>}
          {sent && !revealed && <span>Esperando al cierre de la ronda</span>}
        </div>
        <div className="g-player-choices">
          {question.options.map((option,i)=>{
            const correct=revealed && i===question.correctIndex;
            const chosen=selected===i && (sent || revealed);
            const className='g-player-choice'+(correct?' is-correct':'')+(chosen?' is-chosen':'');
            const body=<>
              <span className={'g-choice-symbol g-symbol-'+i}><Shape index={i}/><b>{letters[i]}</b></span>
              <span className="g-choice-copy"><strong>{option}</strong>
                {(chosen || correct) && <small>{correct && <Icon name="check" size={14}/>}
                  {correct && chosen?'Correcta · Tu respuesta':correct?'Correcta':'Tu respuesta'}
                </small>}
              </span>
            </>;
            return canChoose
              ? <button type="button" className={className} key={i} disabled={busy} onClick={()=>answer(i)} aria-label={'Respuesta '+letters[i]+': '+option}>{body}</button>
              : <div className={className} key={i}>{body}</div>;
          })}
        </div>
        {revealed && question.explanation && <div className="g-player-explanation"><Icon name="book" size={17}/><p>{question.explanation}</p></div>}
      </div>
    </div>
  </section>;
}
