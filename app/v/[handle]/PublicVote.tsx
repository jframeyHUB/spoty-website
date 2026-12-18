'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// Free public vote: first name + email, Cloudflare human check, then a "Confirm your vote" email.
// The vote counts when they click the link. No profile or app needed.
type Human = { mount: (el: HTMLElement) => Promise<string>; token: (id: Promise<string>) => Promise<string>; reset: (id: Promise<string>) => void };
declare global { interface Window { spotyHuman?: Human } }

function loadHuman(): Promise<Human> {
  if (window.spotyHuman) return Promise.resolve(window.spotyHuman);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-spoty-human]');
    const s = (existing as HTMLScriptElement) || Object.assign(document.createElement('script'), { src: '/turnstile.js', async: true });
    s.setAttribute('data-spoty-human', '1');
    s.addEventListener('load', () => (window.spotyHuman ? resolve(window.spotyHuman) : reject(new Error('no check'))));
    s.addEventListener('error', () => reject(new Error('check failed to load')));
    if (!existing) document.head.appendChild(s);
  });
}

export default function PublicVote({ handle, firstName, joinHref }: { handle: string; firstName: string; joinHref: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [already, setAlready] = useState(false);
  const opened = useRef(Date.now());
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<Promise<string> | null>(null);
  const human = useRef<Human | null>(null);

  useEffect(() => {
    let live = true;
    loadHuman().then((h) => { if (!live || !box.current) return; human.current = h; widget.current = h.mount(box.current); }).catch(() => { /* server lets real people through if Cloudflare is down */ });
    return () => { live = false; };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const token = human.current && widget.current ? await human.current.token(widget.current) : '';
    try {
      const r = await fetch('/api/vote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle, first_name: name.trim(), email: email.trim(), message: message.trim(), token, t: opened.current, company_site: trap })
      });
      const d = await r.json().catch(() => ({}));
      if (d.ok) setSentTo(email.trim());
      else { setError(d.error || 'Something went wrong. Please try again.'); if (d.already) setAlready(true); }
    } catch { setError('No connection. Please try again.'); }
    setBusy(false);
    if (human.current && widget.current) human.current.reset(widget.current);
  }

  if (sentTo) {
    return (
      <div className="card card-pad stack" style={{ borderTop: '3px solid var(--gold)' }}>
        <p className="eyebrow">One last step</p>
        <h2>Check your email</h2>
        <p className="muted">We've sent a link to <b>{sentTo}</b>. Click <b>Confirm my vote</b> and your vote for {firstName} counts.</p>
        <p className="soft small">Can't see it? Check your junk folder. It comes from hello@spoty.club.</p>
      </div>
    );
  }

  return (
    <form className="card card-pad stack" style={{ borderTop: '3px solid var(--gold)' }} onSubmit={submit}>
      <p className="eyebrow">Sales Person of the Year 2027</p>
      <h2>Vote for {firstName}</h2>
      <p className="muted small">Voting is free and takes 30 seconds. No app, no account.</p>
      <label className="f">Your first name
        <input className="input" required maxLength={40} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="f">Your email <span className="hint">We'll send a link to confirm your vote. Never shown publicly.</span>
        <input className="input" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="f">Add a message <span className="hint">Optional. {firstName} will see it.</span>
        <textarea className="input" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Why does ${firstName} deserve it?`} />
        <span className="count">{message.length}/300</span>
      </label>
      <input type="text" name="company_site" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
      <div ref={box} />
      {error ? <p className={already ? 'alert alert-ok' : 'alert alert-err'} role="alert">{error}</p> : null}
      <button className="btn btn-gold btn-block" disabled={busy}>{busy ? 'Sending…' : `Vote for ${firstName}, free`}</button>
      <p className="soft small">One vote per person, per salesperson, per year. By voting you agree to the <Link href="/rules">rules</Link> and <a href="/privacy">privacy policy</a>.</p>
      <div className="alert alert-info small">In sales too? <Link href={joinHref}><b>Join SPOTY free</b></Link> to get your own vote link and vote as a member.</div>
    </form>
  );
}
