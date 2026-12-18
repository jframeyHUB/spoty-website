'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { friendlyError } from '@/lib/util';
import PublicVote from './PublicVote';

// The vote area at the bottom of the vote card: members vote in one tap, everyone else votes by email.
export default function VoteBox({ candidateId, firstName, handle, signedIn, hasProfile, alreadyVoted }:
  { candidateId: string; firstName: string; handle: string; signedIn: boolean; hasProfile: boolean; alreadyVoted: boolean }) {
  const router = useRouter();
  const [withMessage, setWithMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function vote() {
    setBusy(true); setError('');
    const { error } = await supabaseBrowser().rpc('cast_member_vote', { p_candidate: candidateId, p_message: (withMessage && message.trim()) || null });
    setBusy(false);
    if (error) return setError(friendlyError(error.message));
    setDone(true);
    router.refresh();
  }

  if (alreadyVoted || done) {
    return (
      <div className="vc-done">
        <span className="vc-tick" aria-hidden="true">✓</span>
        <h2>You voted for {firstName}</h2>
        <p className="muted small">Thank you. One vote per salesperson, per year.</p>
        <Link href="/get-votes" className="btn btn-navy btn-block">Get votes for yourself</Link>
      </div>
    );
  }

  if (!signedIn || !hasProfile) {
    const next = encodeURIComponent(`/v/${handle}`);
    return <PublicVote handle={handle} firstName={firstName} joinHref={signedIn ? `/onboarding?next=${next}` : `/login?next=${next}`} />;
  }

  return (
    <div className="vc-action">
      {withMessage ? (
        <textarea className="input" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Why does ${firstName} deserve it? (optional)`} aria-label="Message" />
      ) : (
        <button type="button" className="vc-link" onClick={() => setWithMessage(true)}>+ Add a message for {firstName}</button>
      )}
      {error ? <p className="alert alert-err" role="alert">{error}</p> : null}
      <button className="btn btn-gold btn-block vc-big" onClick={vote} disabled={busy}>{busy ? 'Voting…' : `Vote for ${firstName}`}</button>
      <p className="vc-free">Free · One vote per salesperson per year</p>
    </div>
  );
}
