import type { Metadata } from 'next';
import { supabaseServer } from '@/lib/supabase/server';
import FoundingSignup from './FoundingSignup';
import FloatingVotes from '@/components/FloatingVotes';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Become a Founding Member',
  description: 'Invite 3 salespeople to SPOTY and become a Founding Member: a gold badge on your profile for life. First 1,000 only.',
  openGraph: {
    title: 'Become a SPOTY Founding Member', description: 'Invite 3 salespeople. Gold badge for life. First 1,000 only.', url: 'https://www.spoty.club/founding',
    images: [{ url: '/assets/og-founding.png?v=1', width: 1200, height: 630, alt: 'Become a SPOTY Founding Member. First 1,000 only.' }]
  },
  twitter: { card: 'summary_large_image', images: ['/assets/og-founding.png?v=1'] }
};

type Recruiter = { rank: number; first_name: string; invites: number; founding: boolean };

export default async function FoundingPage() {
  const supabase = await supabaseServer();
  const [{ data: left }, { data: top }, { data: wallData }] = await Promise.all([
    supabase.rpc('founding_left'), supabase.rpc('top_recruiters', { p_limit: 10 }), supabase.rpc('founding_wall', { p_limit: 1000 })
  ]);
  const placesLeft = typeof left === 'number' ? left : 1000;
  const taken = 1000 - placesLeft;
  const recruiters = (top as Recruiter[] | null) || [];
  const wall = (wallData as { founding_number: number; first_name: string }[] | null) || [];
  const pad = (n: number) => String(n).padStart(3, '0');

  return (
    <div className="fm-page">
      <header className="fm-top">
        <div className="fm-top-in">
          <a href="/" aria-label="SPOTY home" className="fm-logo"><img src="/assets/spoty-logo-horizontal.svg" alt="SPOTY, Sales Person of the Year" width={170} height={48} /></a>
          <nav className="fm-nav" aria-label="Main">
            <a href="/founding" className="on" aria-current="page">★ Founding Members</a>
            <a href="/#leaderboard">Leaderboard</a>
            <a href="/#how">How it works</a>
            <a href="/#awards">Awards</a>
            <a href="/#honours">Honours</a>
            <a href="/#faq">FAQ</a>
            <a href="/#contact">Contact</a>
          </nav>
          <a href="#join" className="btn btn-gold btn-sm fm-top-cta">Get my invite link</a>
        </div>
      </header>

      {/* Hero */}
      <section className="fm-hero">
        <FloatingVotes />
        <div className="fm-hero-in">
          <div>
            <p className="eyebrow" style={{ color: 'var(--gold-light)' }}>SPOTY 2027 · First 1,000 only</p>
            <h1>Become a Founding Member.</h1>
            <p className="fm-lede">Invite 3 salespeople to SPOTY and earn the gold Founding Member badge, shown next to your name on every leaderboard, for life.</p>
            <div className="fm-count">
              <div className="fm-count-bar"><span style={{ width: `${Math.max(1.5, (taken / 1000) * 100)}%` }} /></div>
              <p><b>{placesLeft.toLocaleString('en-GB')}</b> of 1,000 places left</p>
            </div>
            <a href="#join" className="btn btn-gold">Get my invite link</a>
          </div>
          <div className="fm-badge-big" aria-hidden="true">
            <img src="/assets/spoty-mark.svg" alt="" width={200} height={240} />
            <span>Founding Member</span>
            <small>SPOTY 2027</small>
          </div>
        </div>
      </section>

      <main className="fm-main">
        {/* How it works */}
        <section className="fm-section">
          <p className="eyebrow">How it works</p>
          <h2>Three salespeople. That's it.</h2>
          <div className="fm-steps">
            <div className="card card-pad"><span className="fm-num">1</span><h3>Get your link</h3><p className="muted">Join the SPOTY list with your name and email. You get your own invite link straight away.</p></div>
            <div className="card card-pad"><span className="fm-num">2</span><h3>Invite 3 salespeople</h3><p className="muted">Share it on LinkedIn, WhatsApp or anywhere. We email you each time someone joins through your link.</p></div>
            <div className="card card-pad"><span className="fm-num">3</span><h3>You're a Founding Member</h3><p className="muted">The moment your third salesperson joins, the badge is yours. For life.</p></div>
          </div>
        </section>

        {/* What you get */}
        <section className="fm-section">
          <p className="eyebrow">What you get</p>
          <h2>The badge that says you were first.</h2>
          <div className="fm-perks">
            <ul className="fm-list">
              <li><b>The gold Founding Member badge</b> on your SPOTY profile and vote page, for life.</li>
              <li><b>A gold rosette next to your name</b> on every leaderboard you appear on: world, country and age.</li>
              <li><b>First into SPOTY</b> when the doors open in January 2027, ahead of everyone else.</li>
              <li><b>A place on the Top recruiters board</b> for everyone who keeps inviting.</li>
              <li><b>Bragging rights.</b> Only 1,000 salespeople in the world will ever have it.</li>
            </ul>
            <div className="stack" style={{ gap: 12 }}>
              <p className="soft small" style={{ fontWeight: 700 }}>On your profile</p>
              <div className="card fm-mock">
                <div className="fm-mock-hero" />
                <div style={{ padding: '0 18px 18px' }}>
                  <span className="av fm-mock-av fm-logo-av" style={{ width: 72, height: 72 }}><img src="/assets/spoty-mark.svg" alt="" /></span>
                  <p style={{ fontWeight: 800, fontSize: 19, marginTop: 6 }}>Your name</p>
                  <p><span className="fm-badge">★ Founding Member · 2027</span></p>
                  <p className="soft small" style={{ marginTop: 4 }}>Your job title · Your country</p>
                </div>
              </div>
              <p className="soft small" style={{ fontWeight: 700 }}>On the leaderboard</p>
              <div className="card">
                <div className="lb-row" style={{ borderBottom: 0 }}>
                  <span className="medal m1">1</span>
                  <span className="av fm-logo-av" style={{ width: 44, height: 44 }}><img src="/assets/spoty-mark.svg" alt="" /></span>
                  <div style={{ minWidth: 0 }}><div className="lb-name">Your name<span className="fm-dot" title="Founding Member" /></div><div className="lb-sub">Your job title</div></div>
                  <div className="lb-votes"><b>231</b><span>votes</span></div>
                </div>
              </div>
              <p className="soft small">How your badge will look.</p>
            </div>
          </div>
        </section>

        {/* Join */}
        <section id="join" className="fm-section fm-join card">
          <div>
            <p className="eyebrow">Start now</p>
            <h2>Get your invite link</h2>
            <p className="muted" style={{ marginTop: 6 }}>{placesLeft.toLocaleString('en-GB')} Founding Member places left.</p>
          </div>
          <FoundingSignup />
        </section>

        {/* Wall of Founding Members */}
        <section className="fm-section">
          <p className="eyebrow">The first 1,000</p>
          <h2>Wall of Founding Members</h2>
          <p className="muted" style={{ marginTop: 6 }}>Every Founding Member, numbered in the order they earned it. Once all 1,000 numbers are gone, they're gone for good.</p>
          <div className="fm-wall">
            {wall.map((m) => (
              <div key={m.founding_number} className="fm-tile">
                <span className="fm-tile-mark" aria-hidden="true" />
                <b>#{pad(m.founding_number)}</b>
                <span>{m.first_name}</span>
              </div>
            ))}
            {wall.length < 1000 ? (
              <a href="#join" className="fm-tile fm-tile-next">
                <span className="fm-tile-mark" aria-hidden="true" />
                <b>#{pad(wall.length + 1)}</b>
                <span>{wall.length === 0 ? 'Be the first' : 'Could be you'}</span>
              </a>
            ) : null}
          </div>
        </section>

        {/* Top recruiters */}
        <section className="fm-section">
          <p className="eyebrow">Live</p>
          <h2>Top recruiters</h2>
          <div className="card" style={{ marginTop: 14 }}>
            {recruiters.length === 0 ? <p className="empty">Nobody yet. Your name could be first.</p> : recruiters.map((r) => (
              <div key={`${r.rank}-${r.first_name}`} className="lb-row" style={{ gridTemplateColumns: '44px minmax(0,1fr) auto' }}>
                {Number(r.rank) <= 3 ? <span className={`medal m${r.rank}`}>{r.rank}</span> : <span className="rank">{r.rank}</span>}
                <div className="lb-name">{r.first_name}{r.founding ? <span className="fm-badge" style={{ marginLeft: 8 }}>★ Founding Member</span> : null}</div>
                <div className="lb-votes"><b>{r.invites}</b><span>invited</span></div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="fm-section">
          <p className="eyebrow">Questions</p>
          <h2>The small print</h2>
          <div className="fm-faq">
            <details><summary>Who counts as an invite?</summary><p>A salesperson who joins the SPOTY list through your personal link, with an email address that wasn't already on the list, and confirms it by clicking the link in their welcome email. You need to confirm your own email too.</p></details>
            <details><summary>Do the people I invite become Founding Members too?</summary><p>Not automatically. They get their own link, and become Founding Members when they invite 3 salespeople themselves. So tell them.</p></details>
            <details><summary>When do I get the badge?</summary><p>You're a Founding Member the moment your third invite joins, and we'll email you. The badge appears on your profile when SPOTY opens in January 2027. Create your profile with the same email you used here.</p></details>
            <details><summary>What happens after 1,000?</summary><p>That's it. Founding Member status closes for good once 1,000 people have earned it.</p></details>
            <details><summary>Does it help me win an award?</summary><p>No. Awards are decided only by votes. The badge shows you were one of the first, nothing more. That's what makes it worth having.</p></details>
            <details><summary>Does it cost anything?</summary><p>No. Joining SPOTY and becoming a Founding Member are free.</p></details>
          </div>
        </section>
      </main>

      <footer className="fm-site-foot">
        <div className="fm-site-foot-in">
          <a href="/" aria-label="SPOTY home"><img src="/assets/spoty-logo-horizontal.svg" alt="SPOTY" width={140} height={40} /></a>
          <p><a href="mailto:sales@spoty.club">sales@spoty.club</a> · <a href="/rules">Rules</a> · <a href="/privacy">Privacy</a></p>
          <p className="small">© 2026 SPOTY. App coming soon to the App Store and Google Play.</p>
        </div>
      </footer>
    </div>
  );
}
