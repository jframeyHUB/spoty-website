// Free public voting, step 2: the "Confirm my vote" link from the email. Counts the vote and shows the vote page.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';


type Confirmed = { status: string; candidate_handle: string | null; candidate_first_name: string | null; voter_name: string | null };

export async function GET(req: Request) {
  const url = new URL(req.url), SITE = url.origin;
  const token = url.searchParams.get("t") || "";
  const db = supabaseAdmin();
  if (!db || !/^[a-f0-9]{32,64}$/.test(token)) return NextResponse.redirect(`${SITE}/?vote=invalid`, 302);
  const { data, error } = await db.rpc('confirm_public_vote', { p_token: token });
  const row = (data as Confirmed[] | null)?.[0];
  if (error) console.error('confirm_public_vote error', error.message);
  if (!row || !row.candidate_handle) return NextResponse.redirect(`${SITE}/?vote=invalid`, 302);
  const status = row.status === 'ok' ? 'counted' : row.status; // counted | already_voted | expired | voting_closed
  return NextResponse.redirect(`${SITE}/v/${row.candidate_handle}?vote=${status}`, 302);
}
