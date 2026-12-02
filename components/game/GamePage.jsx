'use client';

import Link from 'next/link';
import { Header } from './shared';
import { Hub, Invitations } from './Hub';
import Editor from './Editor';
import Arena from './Arena';
import { AppearanceProvider } from '../training/appearance-context';

function Restricted() {
  return <><Header campus/><main className="g-container g-narrow"><div className="g-card g-pad">
    <h1>Acceso de Personas</h1>
    <p>El equipo de Personas crea los cuestionarios y presenta las partidas.</p>
    <Link href="/directo" className="g-btn">Ver mis invitaciones</Link>
  </div></main></>;
}

// Los enlaces antiguos a resultados y partidas guardadas conservan su identificador anterior.
const sessionIdPattern = /^(?:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|\d{6})$/i;

export default function GamePage({path,user}){
  const [mode = '', id = ''] = path;
  const validRoom = path.length === 2 && sessionIdPattern.test(id);
  const admin = user.role === 'admin';
  let content;
  if (!mode) {
    content = admin ? <Hub user={user}/> : <Invitations user={user}/>;
  } else if (mode === 'jugar' && validRoom) {
    content = <Arena sessionId={id} host={false} userId={user.id}/>;
  } else if (mode === 'editar' && id && path.length === 2) {
    content = admin ? <Editor id={id}/> : <Restricted/>;
  } else if (mode === 'presentar' && validRoom) {
    content = admin ? <Arena sessionId={id} host userId={user.id}/> : <Restricted/>;
  } else if (mode === 'ensayar' && validRoom) {
    content = admin ? <Arena sessionId={id} host userId={user.id} rehearsalRoute/> : <Restricted/>;
  } else {
    content = <><Header campus/><main className="g-container g-narrow"><div className="g-card g-pad"><h1>Sala no disponible</h1><Link className="g-btn" href="/directo">{admin ? 'Volver a la biblioteca' : 'Ver mis invitaciones'}</Link></div></main></>;
  }
  return <AppearanceProvider user={user} displayOnly><div className="tq-game">{content}</div></AppearanceProvider>;
}
