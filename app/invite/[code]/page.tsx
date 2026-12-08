import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { supabaseServer } from '@/lib/supabase/server';
import ShareLink from '@/components/ShareLink';
import FloatingVotes from '@/components/FloatingVotes';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your invite link', robots: { index: false } };

type Status = { first_name: string | null; invites: number; founding: boolean; founding_left: number; founding_number: number | null };
type Recruiter = { rank: number; first_name: string; invites: number; founding: boolean };

export default async function InvitePage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ confirmed?: string }> }) {
  const { code } = await params;
  const { confirmed } = await searchParams;
  const supabase = await supabaseServer();
  const [{ data: s }, { data: top }] = await Promise.all([
    supabase.rpc('invite_status', { p_code: code }),
    supabase.rpc('top_recruiters', { p_limit: 10 })
  ]);
  const status = (s as Status[] | null)?.[0];
  if (!status) notFound();
  const recruiters = (top as Recruiter[] | null) || [];
  const n = Number(status.invites);
  const link = `https://spoty.club/?ref=${code}`;
  const name = status.first_name ? `${status.first_name}'s` : 'Your';

  return (
    <div className="auth-wrap" style={{ alignItems: 'start', paddingTop: 40 }}>
      <FloatingVotes />
      <div className="stack" style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 520, gap: 16 }}>
        <div className="auth-card" style={{ maxWidth: 'none' }}>
          <a href="/" aria-label="SPOTY home" className="auth-brand"><img src="/assets/spoty-logo-horizontal.svg" alt="SPOTY, Sales Person of the Year" width={254} height={72} /></a>
          <div className="stack" style={{ paddingTop: 28 }}>
            {confirmed ? <p className="alert alert-ok"><b>Email confirmed ✓</b> You're on the list. Now share your link: invites count once the people you invite confirm too.</p> : null}
            <div>
              <p className="eyebrow">{name} invite link</p>
              {status.founding ? (
                <>
                  <h1 style={{ marginTop: 6 }}>{status.founding_number ? `You're Founding Member #${String(status.founding_number).padStart(3, '0')}` : "You're a Founding Member"} 🏆</h1>
                  <p className="muted" style={{ marginTop: 6 }}>You'll have the Founding Member badge on your SPOTY profile for life. You're on the <a href="/founding">Wall of Founding Members</a>. Keep inviting to climb the top recruiters board.</p>
                </>
              ) : (
                <>
                  <h1 style={{ marginTop: 6 }}>{n === 0 ? 'Invite 3 salespeople' : `${n} of 3 invited`}</h1>
                  <p className="muted" style={{ marginTop: 6 }}>Bring 3 salespeople to SPOTY with your link and become a <b>Founding Member</b>: a gold badge on your profile for life. Only {Number(status.founding_left).toLocaleString('en-GB')} places left.</p>
                </>
              )}
            </div>
            <div className="fm-progress" aria-label={`${Math.min(n, 3)} of 3 invites`}>
              {[0, 1, 2].map((i) => <span key={i} className={i < n ? 'on' : ''}>{i < n ? '✓' : i + 1}</span>)}
            </div>
            <ShareLink url={link} name="SPOTY" />
            <p className="soft small">When someone joins through your link and confirms their email, we'll let you know.</p>
          </div>
        </div>

        <section className="card">
          <div className="card-head"><h2>Top recruiters</h2><span className="soft small">Most salespeople invited</span></div>
          {recruiters.length === 0 ? <p className="empty">Nobody yet. Be the first on the board.</p> : recruiters.map((r) => (
            <div key={`${r.rank}-${r.first_name}`} className="lb-row" style={{ gridTemplateColumns: '44px minmax(0,1fr) auto' }}>
              {Number(r.rank) <= 3 ? <span className={`medal m${r.rank}`}>{r.rank}</span> : <span className="rank">{r.rank}</span>}
              <div className="lb-name">{r.first_name}{r.founding ? <span className="fm-badge" style={{ marginLeft: 8 }}>★ Founding Member</span> : null}</div>
              <div className="lb-votes"><b>{r.invites}</b><span>invited</span></div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
