'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useHuman } from '@/lib/human';

export default function LoginForm() {
  const params = useSearchParams();
  const next = params.get('next') || '/leaderboard';
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [agree, setAgree] = useState(false);
  // Cloudflare human check: Supabase refuses to send a code without a pass once CAPTCHA protection is on.
  const human = useHuman();

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (!agree) return setError('Please confirm you are 18 or over and agree to the rules.');
    setBusy(true);
    const captchaToken = (await human.token()) || undefined;
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, captchaToken } });
    human.reset(); // each pass works once
    setBusy(false);
    if (error) {
      console.error('Send code error', error.status, error.message);
      const wait = error.message.match(/after (\d+) seconds?/);
      if (wait) return setError(`For security, you can ask for a new code once a minute. Please wait ${wait[1]} seconds, then try again. Your last code still works.`);
      if (/captcha/i.test(error.message)) return setError("We couldn't check you're human. Please refresh the page and try again.");
      if (/rate|too many/i.test(error.message)) return setError('Too many codes requested. Please wait a few minutes, or use the code we already sent.');
      return setError("We couldn't send your code. Please try again in a minute.");
    }
    setStage('code');
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const token = code.replace(/\D/g, '');
    if (token.length < 6 || token.length > 8) return setError('Enter the 6-digit code from your email.');
    setBusy(true);
    try {
      const res = await fetch('/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, token, next }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) { setBusy(false); return setError(data.error || 'Something went wrong. Please try again.'); }
      // Full page load so every page sees the new sign-in straight away.
      window.location.assign(data.to);
    } catch {
      setBusy(false);
      setError('Something went wrong. Please check your connection and try again.');
    }
  }

  return (
    <div className="auth-card">
      <a href="/" aria-label="SPOTY home" className="auth-brand"><img src="/assets/spoty-logo-horizontal.svg" alt="SPOTY, Sales Person of the Year" width={254} height={72} /></a>
      {stage === 'email' ? (
        <form onSubmit={sendCode} className="stack" style={{ marginTop: 22 }}>
          <div>
            <p className="eyebrow">Sales Person of the Year 2027</p>
            <h1 style={{ marginTop: 6 }}>Sell me this vote.</h1>
            <p className="muted" style={{ marginTop: 6 }}>Join free or sign in. We'll email you a 6-digit code, so there's no password to remember.</p>
          </div>
          <label className="f">Work or personal email
            <input className="input" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoFocus />
          </label>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span className="small muted">I'm 18 or over and agree to the <a href="/rules" target="_blank">SPOTY rules</a> and <a href="/privacy" target="_blank">privacy policy</a>.</span>
          </label>
          {error ? <p className="alert alert-err" role="alert">{error}</p> : null}
          <button className="btn btn-gold btn-block" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
          <p className="soft small" style={{ textAlign: 'center', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <b style={{ color: 'var(--ink)' }}>Already have an account?</b> Enter the same email and we'll sign you straight in.
          </p>
        </form>
      ) : (
        <form onSubmit={verify} className="stack" style={{ marginTop: 22 }}>
          <div>
            <p className="eyebrow">Check your inbox</p>
            <h1 style={{ marginTop: 6 }}>Enter your code</h1>
            <p className="muted" style={{ marginTop: 6 }}>We sent a 6-digit code to <b>{email}</b>. It can take a minute, so check your spam folder too. Use the code from the newest email: each new code replaces the last one.</p>
          </div>
          <input className="input code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoFocus aria-label="6-digit code" />
          {error ? <p className="alert alert-err" role="alert">{error}</p> : null}
          <button className="btn btn-gold btn-block" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
          <div className="row spread small">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStage('email'); setCode(''); setError(''); }}>Use another email</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => sendCode()}>Send a new code</button>
          </div>
        </form>
      )}
      {/* Cloudflare human check: invisible for most people; shows a tick box only when Cloudflare is unsure. */}
      <div ref={human.box} style={{ marginTop: 12 }} />
    </div>
  );
}
