'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useHuman } from '@/lib/human';

// Free public vote, made as simple as possible: one big button, then first name + email.
// A Cloudflare human check runs in the background, then we email a "Confirm my vote" link.
// The vote counts when they click it. No profile, no app, no password.
export default function PublicVote({ handle, firstName, joinHref }: { handle: string; firstName: string; joinHref: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [withMessage, setWithMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [already, setAlready] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const opened = useRef(Date.now());
  const human = useHuman();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setAlready(false);
    const token = await human.token();
    try {
      const r = await fetch('/api/vote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle, first_name: name.trim(), email: email.trim(), message: withMessage ? message.trim() : '', token, t: opened.current, company_site: trap })
      });
      const d = await r.json().catch(() => ({}));
      if (d.ok) setSentTo(email.trim());
      else { setError(d.error || 'Something went wrong. Please try again.'); setAlready(Boolean(d.already)); }
    } catch { setError('No connection. Please try again.'); }
    setBusy(false);
    human.reset();
  }

  if (sentTo) {
    return (
      <div className="vc-done">
        <span className="vc-tick" aria-hidden="true">✉</span>
        <h2>Check your email</h2>
        <p className="muted">Tap <b>Confirm my vote</b> in the email we sent to <b>{sentTo}</b> and your vote for {firstName} counts.</p>
        <p className="soft small">Not there? Check junk. It's from hello@spoty.club.</p>
      </div>
    );
  }

  return (
    <form className="vc-action" onSubmit={submit}>
      {/* The human check mounts here; it's invisible for almost everyone. */}
      <div ref={human.box} />
      {!open ? (
        <button type="button" className="btn btn-gold btn-block vc-big" onClick={() => setOpen(true)}>Vote for {firstName}</button>
      ) : (
        <>
          <input className="input" required maxLength={40} autoComplete="given-name" placeholder="Your first name" aria-label="Your first name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          <input className="input" type="email" required maxLength={254} autoComplete="email" inputMode="email" placeholder="Your email" aria-label="Your email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {withMessage ? (
            <textarea className="input" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Why does ${firstName} deserve it? (optional)`} aria-label="Message" />
          ) : (
            <button type="button" className="vc-link" onClick={() => setWithMessage(true)}>+ Add a message for {firstName}</button>
          )}
          <input type="text" name="company_site" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} className="vc-trap" />
          {error ? <p className={already ? 'alert alert-ok' : 'alert alert-err'} role="alert">{error}</p> : null}
          <button className="btn btn-gold btn-block vc-big" disabled={busy}>{busy ? 'Sending…' : 'Send my vote'}</button>
          <p className="soft small vc-fine">We'll email you a link to confirm. Your email is never shown. <Link href="/rules">Rules</Link> · <a href="/privacy">Privacy</a></p>
        </>
      )}
      <p className="vc-free">Free · No app · One vote per person per year</p>
      <p className="soft small vc-join">In sales? <Link href={joinHref}>Get your own vote link</Link></p>
    </form>
  );
}
