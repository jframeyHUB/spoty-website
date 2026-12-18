import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSession, supabaseServer } from '@/lib/supabase/server';
import Shell from '@/components/Shell';
import Avatar from '@/components/Avatar';
import VoteBox from './VoteBox';
import ReportButton from './ReportButton';
import ShareLink from '@/components/ShareLink';
import VoteQR from '@/components/VoteQR';
import { countryName } from '@/lib/countries';
import { ordinal, voteLink } from '@/lib/util';

export const dynamic = 'force-dynamic';

type Card = {
  id: string; handle: string; first_name: string; last_name: string; photo_url: string | null; country: string; area: string | null;
  job_title: string | null; profession: string | null; company: string | null; pronouns: string | null; bio: string | null; age: number | null;
  votes: number; global_rank: number; national_rank: number; joined: string; i_voted: boolean; is_me: boolean;
};

async function load(handle: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('profile_card', { p_handle: handle });
  return (data?.[0] as Card) || null;
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const c = await load((await params).handle);
  if (!c) return { title: 'Not found' };
  const name = `${c.first_name} ${c.last_name}`;
  return {
    title: `Vote for ${name}`,
    description: `${name} is going for Sales Person of the Year 2027. ${c.job_title || ''}${c.profession ? ` · ${c.profession}` : ''}. Vote at spoty.club.`,
    openGraph: { title: `Vote for ${name} · SPOTY 2027`, description: 'Sell me this vote. The global awards for salespeople.' }
  };
}

const VOTE_NOTE: Record<string, [string, string]> = {
  counted: ['alert-ok', 'Your vote is counted. Thank you!'],
  already_voted: ['alert-ok', 'You had already voted for them this year. Thank you!'],
  expired: ['alert-err', 'That link has expired. Vote again below and we will send you a new one.'],
  voting_closed: ['alert-err', 'Voting for SPOTY 2027 has closed.']
};

export default async function VotePage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<{ vote?: string }> }) {
  const { handle } = await params;
  const note = VOTE_NOTE[(await searchParams).vote || ''];
  const [card, session] = await Promise.all([load(handle), getSession()]);
  if (!card) notFound();
  const { supabase, user, profile } = session;
  const name = `${card.first_name} ${card.last_name}`;
  const { data: fm } = await supabase.from('profiles').select('founding_member, founding_number').eq('id', card.id).maybeSingle();

  const voted = note && note[0] === 'alert-ok';
  const where = card.country === 'GB' ? 'the UK' : countryName(card.country);

  return (
    <Shell profile={profile}>
      <div className="vc-wrap">
        {card.is_me ? (
          <div className="vc-qr">
            <p className="eyebrow">This is your vote page</p>
            <VoteQR url={voteLink(card.handle)} name={name} />
          </div>
        ) : null}
        {note ? <p className={`alert ${note[0]}`} role="status">{note[1]}</p> : null}

        <article className="vc-card">
          <div className="vc-banner"><span>Sales Person of the Year 2027</span></div>
          <div className="vc-body">
            <span className="vc-av"><Avatar p={card} size={112} /></span>
            <h1>{name}{card.pronouns ? <span className="vc-pronouns"> ({card.pronouns})</span> : null}</h1>
            {fm?.founding_member ? <p><span className="fm-badge">★ Founding Member{fm.founding_number ? ` #${String(fm.founding_number).padStart(3, '0')}` : ''}</span></p> : null}
            {card.job_title || card.company ? <p className="vc-role">{[card.job_title, card.company].filter(Boolean).join(' · ')}</p> : null}
            <p className="soft small">{[card.profession, card.area, countryName(card.country), card.age ? `${card.age} years old` : null].filter(Boolean).join(' · ')}</p>
            {card.bio ? <p className="vc-bio">“{card.bio}”</p> : null}
          </div>
          <div className="vc-stats">
            <div><b>{Number(card.votes).toLocaleString('en-GB')}</b><span>Votes</span></div>
            <div><b>{ordinal(Number(card.global_rank))}</b><span>In the world</span></div>
            <div><b>{ordinal(Number(card.national_rank))}</b><span>In {where}</span></div>
          </div>
          <div className="vc-foot">
            {card.is_me ? (
              <div className="stack" style={{ gap: 10 }}>
                <ShareLink url={voteLink(card.handle)} name={name} />
                <Link href="/profile/edit" className="btn btn-line btn-sm" style={{ alignSelf: 'center' }}>Edit profile</Link>
              </div>
            ) : voted ? (
              <div className="vc-done">
                <span className="vc-tick" aria-hidden="true">✓</span>
                <h2>Thanks for backing {card.first_name}</h2>
                {!profile ? <><p className="muted small">In sales? Create your free profile and get your own vote link.</p><Link href="/login" className="btn btn-navy btn-block">Join SPOTY free</Link></> : null}
              </div>
            ) : (
              <VoteBox
                candidateId={card.id} firstName={card.first_name} handle={card.handle}
                signedIn={Boolean(user)} hasProfile={Boolean(profile)} alreadyVoted={card.i_voted}
              />
            )}
          </div>
        </article>

        <p className="vc-note soft small">
          SPOTY is the global awards for salespeople, decided by votes. Voting is free and closes at midnight (UK time) on 31 December 2027.
          {profile && !card.is_me ? <> <ReportButton profileId={card.id} name={name} /></> : null}
        </p>
      </div>
    </Shell>
  );
}
