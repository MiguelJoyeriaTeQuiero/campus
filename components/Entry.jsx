'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const profiles = [
  { id: 'admin', name: 'Personas', role: 'Gestionar el plan, la plantilla y los concursos' },
  { id: 'celia', name: 'Celia', role: 'Tienda · itinerario y cuaderno práctico' },
  { id: 'marta', name: 'Marta', role: 'Oficina · calendario y acreditaciones' },
];

function Icon({ name = 'arrow', size = 19 }) {
  const paths = {
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    diagonal: <path d="m6 18 12-12M7 6h11v11" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function destination() {
  const next = new URLSearchParams(window.location.search).get('next') || '/campus';
  return /^\/(campus|directo)(?:[/?]|$)/.test(next) && !next.includes('\\') ? next : '/campus';
}

function AccessDialog({ onDismiss, session, error, reloadSession }) {
  const dialogRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [loginError, setLoginError] = useState('');
  const [switchAccount, setSwitchAccount] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  async function login(action, data) {
    if (busy) return;
    setBusy(data.profile || 'login');
    setLoginError('');
    try {
      const response = await fetch('/api/auth/' + action, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.message || 'No se pudo iniciar sesión.');
      window.location.assign(destination());
    } catch (err) {
      setLoginError(err.message);
      setBusy('');
    }
  }

  function submitCredentials(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    login('login', { email: fields.get('email'), password: fields.get('password') });
  }

  const credentials = <form className="entry-credentials-form" onSubmit={submitCredentials}>
    <label>Correo de trabajo<input type="email" name="email" autoComplete="username" required /></label>
    <label>Contraseña<input type="password" name="password" autoComplete="current-password" maxLength={128} required /></label>
    <button className="entry-solid" disabled={!!busy}>{busy === 'login' ? 'Entrando…' : 'Entrar'} <Icon /></button>
  </form>;

  return <dialog className="entry-dialog" ref={dialogRef} aria-labelledby="entry-access-title"
    onCancel={event => { event.preventDefault(); onDismiss(); }}
    onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
    <div className="entry-dialog-body">
      <div className="entry-dialog-top"><img src="/marca/logo.svg" width="170" alt="Te Quiero" /><button className="entry-close" type="button" onClick={onDismiss} aria-label="Cerrar acceso"><Icon name="close" /></button></div>
      <h2 id="entry-access-title">{switchAccount ? 'Cambiar de cuenta' : session?.user ? 'Tu campus' : 'Entrar al campus'}</h2>
      {(error || loginError) && <p className="entry-error" role="alert">{loginError || error}</p>}
      {!session && (error ? <button className="entry-solid" onClick={reloadSession}>Volver a conectar <Icon /></button> : <p role="status">Conectando con el campus…</p>)}
      {session?.user && !switchAccount && <><p>Has iniciado sesión como <strong>{session.user.name}</strong>.</p><button className="entry-solid" onClick={() => window.location.assign(destination())}>Abrir mi espacio <Icon /></button>{session.user.role === 'admin' && <button className="entry-switch" onClick={() => setSwitchAccount(true)}>Entrar con otra cuenta</button>}</>}
      {session && (!session.user || switchAccount) && (session.demo ? <>
        <p>Elige un perfil para explorar el campus con datos de prueba.</p>
        <div className="entry-profiles">{profiles.map(profile => <button type="button" key={profile.id} disabled={!!busy} onClick={() => login('demo', { profile: profile.id })}>
          <span><strong>{profile.name}</strong><small>{profile.role}</small></span><Icon name="diagonal" size={17} />
        </button>)}</div>
        <details className="entry-other-login"><summary>Entrar con mi correo</summary>{credentials}</details>
      </> : credentials)}
    </div>
  </dialog>;
}

export default function Entry({ access = false }) {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [showAccess, setShowAccess] = useState(access);
  const enterRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('No se pudo conectar con el campus.');
        return response.json();
      })
      .then(data => { if (active) setSession(data); })
      .catch(() => { if (active) setSessionError('No hemos podido conectar con el campus.'); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!showAccess) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [showAccess]);

  function openAccount(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (session?.user) return;
    event.preventDefault();
    setShowAccess(true);
  }

  function dismiss() {
    setShowAccess(false);
    if (access) router.replace('/', { scroll: false });
    requestAnimationFrame(() => enterRef.current?.focus({ preventScroll: true }));
  }

  return <div className="entry-page">
    <header className="entry-mast">
      <div className="entry-shell entry-mast-inner">
        <a className="entry-logo" href="/" aria-label="Te Quiero, inicio"><img src="/marca/logo.svg" width="180" height="35" alt="Te Quiero" /></a>
      </div>
    </header>

    <main>
      <section className="entry-hero" aria-labelledby="entry-title">
        <div className="entry-shell entry-hero-inner">
          <div className="entry-hero-copy">
            <h1 id="entry-title">Tu espacio de<br /><span>formación.</span></h1>
            <p className="entry-intro">Retoma un curso, consulta tu próxima sesión y encuentra tus acreditaciones de Te Quiero.</p>
            <a className="entry-enter" ref={enterRef} href={session?.user ? '/campus' : '/acceso'} onClick={openAccount}>
              {session?.user ? 'Continuar en mi campus' : 'Entrar al campus'} <Icon />
            </a>
          </div>
        </div>
      </section>

    </main>
    {showAccess && <AccessDialog session={session} error={sessionError} onDismiss={dismiss} reloadSession={() => { setSessionError(''); setAttempt(value => value + 1); }} />}
  </div>;
}

