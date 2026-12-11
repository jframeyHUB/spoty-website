'use client';
import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

type Human = { mount: (el: HTMLElement) => Promise<string>; token: (id: Promise<string>) => Promise<string>; reset: (id: Promise<string>) => void };
const human = () => (typeof window === 'undefined' ? undefined : (window as unknown as { spotyHuman?: Human }).spotyHuman);
import ShareLink from '@/components/ShareLink';

// Join the waitlist from the Founding Members page and get your invite link straight away.
const OPENED = typeof window === 'undefined' ? 0 : Date.now(); // spots bots that post instantly

export default function FoundingSignup() {
  const [first, setFirst] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ code: string; invites: number; founding: boolean; existing: boolean; confirmed?: boolean } | null>(null);
  const [ref, setRef] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<Promise<string> | null>(null);
  const mountHuman = () => { const h = human(); if (h && box.current && !widget.current) widget.current = h.mount(box.current); };
  useEffect(mountHuman, []);

  useEffect(() => {
    try {
      const fromUrl = new URLSearchParams(location.search).get('ref');
      if (fromUrl && /^[a-z0-9-]{3,24}$/i.test(fromUrl)) localStorage.setItem('spoty_ref', fromUrl.toLowerCase());
      setRef(localStorage.getItem('spoty_ref') || '');
    } catch { /* storage blocked */ }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Please enter a valid email address.');
    setBusy(true);
    try {
      const h = human();
      const token = h && widget.current ? await h.token(widget.current) : '';
      if (h && widget.current && !token) { setError('Please tick “Verify you are human”, then press the button again.'); setBusy(false); return; }
      const r = await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), first_name: first.trim(), ref, t: OPENED, token }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok || !d.code) setError(d.error || 'Something went wrong. Please try again.');
      else setResult(d);
    } catch {
      setError('Something went wrong. Please try again.');
    }
    const h2 = human();
    if (h2 && widget.current) h2.reset(widget.current);
    setBusy(false);
  }

  if (result) {
    const link = `https://spoty.club/?ref=${result.code}`;
    return (
      <div className="stack" style={{ gap: 12 }}>
        <p className="eyebrow">{result.existing ? "You're already on the list" : "You're in"}</p>
        <h3 style={{ fontSize: 22 }}>{result.founding ? "You're a Founding Member 🏆" : 'Now invite 3 salespeople'}</h3>
        <p className="muted">{result.founding ? 'Keep inviting to climb the top recruiters board.' : `Share your personal link. When 3 salespeople join through it, you're a Founding Member.${result.invites ? ` You've invited ${result.invites} so far.` : ''}`}</p>
        {result.confirmed === false ? <p className="alert alert-info small"><b>Check your inbox and confirm your email.</b> Your spot, and the invites you bring, only count once confirmed.</p> : null}
        <ShareLink url={link} name="SPOTY" />
        <a href={`/invite/${result.code}`} className="soft small">See your progress →</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 12 }} noValidate>
      <div className="row wrap-row" style={{ alignItems: 'stretch', gap: 10 }}>
        <input className="input" style={{ flex: '1 1 140px' }} value={first} onChange={(e) => setFirst(e.target.value)} placeholder="First name" autoComplete="given-name" maxLength={40} aria-label="First name" />
        <input className="input" style={{ flex: '2 1 220px' }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" aria-label="Email" />
      </div>
      <Script src="/turnstile.js" strategy="afterInteractive" onReady={mountHuman} />
      <div ref={box} className="human-check" />
      {error ? <p className="alert alert-err" role="alert">{error}</p> : null}
      <button className="btn btn-gold btn-block" disabled={busy}>{busy ? 'Joining…' : 'Get my invite link'}</button>
      <p className="soft small" style={{ textAlign: 'center' }}>Free. Already on the list? Enter the same email to get your link. Founding Members are listed by first name on this page. <a href="/privacy">Privacy</a></p>
    </form>
  );
}
