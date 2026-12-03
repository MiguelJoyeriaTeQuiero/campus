'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './training/ui';
import './entry.css';

const profiles = [
  { id: 'admin', name: 'Personas', role: 'Gestión del plan y del equipo' },
  { id: 'celia', name: 'Celia', role: 'Tienda · Itinerario y cuaderno de prácticas' },
  { id: 'marta', name: 'Marta', role: 'Oficina · Calendario y acreditaciones' },
];

function destination() {
  const requested = new URLSearchParams(window.location.search).get('next');
  if (!requested || !/^\/(campus|directo)(?:[/?#]|$)/.test(requested) || requested.includes('\\')) return '/campus';
  const target = new URL(requested, window.location.origin);
  if (target.origin !== window.location.origin || !/^\/(campus|directo)(\/|$)/.test(target.pathname)) return '/campus';
  return target.pathname + target.search + target.hash;
}

function Credentials({ onLogin, busy }) {
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onLogin('login', { email: form.get('email'), password: form.get('password') });
  }
  return <form className="entry-form" onSubmit={submit}>
    <label>Correo de trabajo<input type="email" name="email" autoComplete="username" required/></label>
    <label>Contraseña<input type="password" name="password" autoComplete="current-password" maxLength={128} required/></label>
    <button className="entry-button" type="submit" disabled={!!busy}>{busy === 'login' ? 'Entrando…' : 'Entrar'} <Icon name="arrow" size={17}/></button>
  </form>;
}

function Access({ session, sessionError, retry, next }) {
  const [switchAccount, setSwitchAccount] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const signedIn = session?.user && !switchAccount;
  const title = switchAccount ? 'Cambiar de cuenta' : signedIn ? 'Tu campus' : 'Entrar al campus';

  async function login(action, body) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(body.profile || 'login');
    setError('');
    try {
      const response = await fetch('/api/auth/' + action, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.user) throw Error(result?.error || result?.message || 'No se pudo iniciar sesión.');
      window.location.assign(destination());
    } catch (problem) {
      setError(problem instanceof TypeError ? 'No se pudo conectar con el campus. Vuelve a intentarlo.' : problem.message);
      setBusy('');
      submitting.current = false;
    }
  }

  return <section className="entry-copy entry-access" aria-labelledby="entry-title">
    <h1 id="entry-title">{title}</h1>
    {(sessionError || error) && <p className="entry-error" role="alert">{error || sessionError}</p>}
    {!session && (sessionError
      ? <button className="entry-button" type="button" onClick={retry}>Volver a conectar <Icon name="arrow" size={17}/></button>
      : <p className="entry-lead" role="status">Conectando con el campus…</p>)}
    {signedIn && <>
      <p className="entry-lead">Has iniciado sesión como <strong>{session.user.name}</strong>.</p>
      <a className="entry-button" href={next}>Abrir mi espacio <Icon name="arrow" size={17}/></a>
      {session.user.role === 'admin' && <button className="entry-text-button" type="button" onClick={() => setSwitchAccount(true)}>Entrar con otra cuenta</button>}
    </>}
    {session && !signedIn && (session.demo ? <>
      <p className="entry-lead">Elige un perfil para explorar el campus con datos de prueba.</p>
      <div className="entry-profiles">
        {profiles.map(({id,name,role}) => <button key={id} type="button" disabled={!!busy} onClick={() => login('demo', { profile: id })}>
          <span><strong>{name}</strong><small>{busy === id ? 'Entrando…' : role}</small></span><Icon name="arrow" size={18}/>
        </button>)}
      </div>
      <details className="entry-other-login"><summary>Entrar con mi correo <Icon name="down" size={16}/></summary><Credentials onLogin={login} busy={busy}/></details>
    </> : <Credentials onLogin={login} busy={busy}/>)}
    {switchAccount && <button className="entry-text-button" type="button" disabled={!!busy} onClick={() => {setSwitchAccount(false);setError('');}}>Volver a mi cuenta</button>}
  </section>;
}

const campusFeatures = [
  { title: 'Guía Te Quiero', description: 'Resuelve una duda de tienda paso a paso.', path: '/campus/guia', icon: 'layers' },
  { title: 'Ojo de joyera', description: 'Examina una pieza y pon a prueba tu ojo.', path: '/campus/ojo-de-joyera', icon: 'gem' },
  { title: 'Catálogo de cursos', description: 'Encuentra tu próxima formación.', path: '/campus/catalogo', icon: 'catalogo' },
];

function CampusCover({ signedIn, enterUrl }) {
  return <main>
    <section className="entry-waves cover-story" aria-labelledby="cover-title">
      <div className="cover-copy">
        <h1 id="cover-title">El oficio <span>de la joyería.</span></h1>
        <p>Aprende a leer una pieza y a acompañar a quien viene a elegirla.</p>
        <Link className="entry-button cover-enter" href={enterUrl}>
          {signedIn ? 'Continuar en mi campus' : 'Entrar al campus'} <Icon name="arrow" size={18}/>
        </Link>
      </div>
    </section>
    <section className="entry-shell cover-directory" id="explorar" aria-labelledby="cover-directory-title">
      <h2 id="cover-directory-title">Dentro del campus</h2>
      <div className="cover-features">
        {campusFeatures.map(({title,description,path,icon}) => <Link className="cover-feature" key={path}
          href={signedIn ? path : '/acceso?next=' + encodeURIComponent(path)}>
          <span className="cover-feature-icon" aria-hidden="true"><Icon name={icon} size={22}/></span>
          <div className="cover-feature-copy"><h3>{title}</h3><p>{description}</p></div>
          <Icon name="arrow" size={17}/>
        </Link>)}
      </div>
    </section>
  </main>;
}

export default function Entry({ access = false }) {
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [next, setNext] = useState('/campus');

  useEffect(() => {
    const controller = new AbortController();
    setNext(destination());
    fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal })
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setSession(data); })
      .catch(() => { if (!controller.signal.aborted) setSessionError('No hemos podido conectar con el campus.'); });
    return () => controller.abort();
  }, [attempt]);

  const loginUrl = next === '/campus' ? '/acceso' : '/acceso?next=' + encodeURIComponent(next);
  return <div className={'entry-page' + (access ? '' : ' cover-page')}>
    <header className="entry-mast"><div className="entry-shell entry-mast-inner">
      <Link className="entry-logo" href="/" aria-label="Te Quiero, inicio"><img src="/marca/logo.svg" width="174" height="34" alt="Te Quiero"/></Link>
      {access ? <Link className="entry-back" href="/"><Icon name="back" size={17}/> Volver al inicio</Link> : <>
        <span className="cover-brand-section">Campus de formación</span>
        <a className="entry-back cover-explore" href="#explorar">Explorar <Icon name="down" size={15}/></a>
      </>}
    </div></header>
    {access ? <main className="entry-waves entry-main">
      <Access session={session} sessionError={sessionError} next={next} retry={() => {setSessionError('');setAttempt(value => value + 1);}}/>
    </main> : <CampusCover signedIn={Boolean(session?.user)} enterUrl={session?.user ? next : loginUrl}/>}
  </div>;
}
