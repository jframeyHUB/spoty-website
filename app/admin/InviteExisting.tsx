'use client';
import { useState } from 'react';

// Admin card: send invite links to people who joined the waitlist before invite links existed.
export default function InviteExisting() {
  const [state, setState] = useState<'idle' | 'checking' | 'ready' | 'sending' | 'done' | 'error'>('idle');
  const [info, setInfo] = useState<{ total?: number; toSend?: number; sent?: number; failed?: number; error?: string }>({});

  async function check() {
    setState('checking');
    const r = await fetch('/api/admin/invite-existing');
    const d = await r.json().catch(() => ({}));
    if (!d.ok) { setInfo({ error: d.error }); return setState('error'); }
    setInfo(d); setState('ready');
  }
  async function send() {
    if (!confirm(`Send the "Become a Founding Member" email to ${info.toSend} people?`)) return;
    setState('sending');
    const r = await fetch('/api/admin/invite-existing', { method: 'POST' });
    const d = await r.json().catch(() => ({}));
    if (!d.ok) { setInfo({ error: d.error }); return setState('error'); }
    setInfo(d); setState('done');
  }

  return (
    <section className="card card-pad stack" style={{ gap: 10 }}>
      <h2>Invite links for early sign-ups</h2>
      <p className="muted small">People who joined the waitlist before invite links existed don't have one yet. This gives each of them a personal link and sends the "Become a Founding Member" email.</p>
      {state === 'idle' ? <button className="btn btn-line btn-sm" style={{ width: 'fit-content' }} onClick={check}>Check who needs one</button> : null}
      {state === 'checking' ? <p className="soft small">Checking…</p> : null}
      {state === 'ready' ? (
        <>
          <p><b>{info.toSend}</b> of {info.total} waitlist contacts need an invite link.</p>
          {info.toSend ? <button className="btn btn-gold btn-sm" style={{ width: 'fit-content' }} onClick={send}>Send {info.toSend} emails</button> : <p className="soft small">Everyone already has a link.</p>}
        </>
      ) : null}
      {state === 'sending' ? <p className="soft small">Sending… keep this page open. It takes about a second per person.</p> : null}
      {state === 'done' ? <p className="alert alert-ok">Sent {info.sent} emails{info.failed ? `, ${info.failed} failed (see Vercel logs)` : ''}.</p> : null}
      {state === 'error' ? <p className="alert alert-err">Something went wrong: {info.error}</p> : null}
    </section>
  );
}
