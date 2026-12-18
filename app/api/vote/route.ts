// Free public voting, step 1: someone with a vote link (or QR code) asks to vote. No profile needed.
// Same fake-vote defences as the waitlist (honeypot, timing, Cloudflare human check, throwaway inboxes,
// junk names, made-up domains, rate limits), then a "Confirm your vote" email. The vote only counts
// when they click the link (/api/vote/confirm). One vote per email per salesperson per season.
import { NextResponse } from 'next/server';
import { voteConfirmEmail, sendEmail } from '@/lib/email';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { EMAIL_RE, DISPOSABLE, isJunkName, domainTakesMail, humanCheck, ipKey, mailBudgetOk } from '@/lib/antibot';

const json = (body: object, status = 200) => NextResponse.json(body, { status });
// Until launch, voting is only open on preview links and locally (same switch as the app pages).
const APP_OPEN = process.env.APP_OPEN === 'true' || process.env.VERCEL_ENV !== 'production';
const VOTES_PER_NETWORK_PER_HOUR = 30; // a whole office voting for a colleague
const REQUESTS_PER_EMAIL_PER_HOUR = 10;

type Requested = { status: string; token: string | null; candidate_first_name: string | null; candidate_last_name: string | null; candidate_handle: string | null; resend: boolean };

export async function POST(req: Request) {
  if (!APP_OPEN) return json({ ok: false, error: 'Voting opens in January 2027. Come back to this link then.' }, 403);
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  if (body.company_site) return json({ ok: true, pending: true }); // honeypot
  const handle = String(body.handle || '').trim().toLowerCase();
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.first_name || '').trim().replace(/[<>]/g, '').slice(0, 40);
  const message = String(body.message || '').trim().replace(/[<>]/g, '').slice(0, 300);
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(handle)) return json({ ok: false, error: "We couldn't find that salesperson." }, 400);
  if (!name) return json({ ok: false, error: 'Please enter your first name.' }, 400);
  if (!EMAIL_RE.test(email) || email.length > 254) return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
  const openedMs = Number(body.t || 0), age = Date.now() - openedMs;
  if (!openedMs || age < 2500 || age > 86_400_000) return json({ ok: true, pending: true }); // bots submit instantly
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const human = await humanCheck(String(body.token || ''), ip);
  if (!human.ok) return json({ ok: false, error: `We couldn't check you're human. Please refresh the page and try again. (code: ${human.code})` }, 400);
  const domain = email.split('@')[1];
  if (DISPOSABLE.has(domain)) return json({ ok: false, error: "Please use your real email address. Temporary inboxes can't confirm a vote." }, 400);
  if (isJunkName(name)) return json({ ok: false, error: 'Please enter your real first name. The salesperson sees who voted for them.' }, 400);
  if (!(await domainTakesMail(domain))) return json({ ok: false, error: `We can't find "${domain}". Please check your email address.` }, 400);

  const key = process.env.RESEND_API_KEY;
  const db = supabaseAdmin();
  if (!key || !db) return json({ ok: false, error: 'Voting is unavailable right now. Please try again soon.' }, 503);

  const { data: netOk } = await db.rpc('hit_rate_limit', { p_key: ipKey(req, 'vote-ip:'), p_limit: VOTES_PER_NETWORK_PER_HOUR, p_window_seconds: 3600 });
  if (netOk === false) return json({ ok: false, error: 'Too many votes from this network. Please try again in an hour.' }, 429);
  const { data: mailOk } = await db.rpc('hit_rate_limit', { p_key: 'vote-email:' + email, p_limit: REQUESTS_PER_EMAIL_PER_HOUR, p_window_seconds: 3600 });
  if (mailOk === false) return json({ ok: false, error: 'Too many votes from this email. Please try again in an hour.' }, 429);

  const { data, error } = await db.rpc('request_public_vote', { p_handle: handle, p_email: email, p_name: name, p_message: message || null });
  const row = (data as Requested[] | null)?.[0];
  if (error || !row) {
    if (error) console.error('request_public_vote error', error.message);
    return json({ ok: false, error: 'Something went wrong. Please try again.' }, 500);
  }
  const who = row.candidate_first_name || 'them';
  switch (row.status) {
    case 'not_found': return json({ ok: false, error: "We couldn't find that salesperson." }, 404);
    case 'voting_closed': return json({ ok: false, error: 'Voting for SPOTY 2027 has closed.' }, 400);
    case 'self_vote': return json({ ok: false, error: "You can't vote for yourself." }, 400);
    case 'already_voted': return json({ ok: false, already: true, error: `You've already voted for ${who} this year. Thank you!` }, 409);
  }

  // Asked again for the same person: re-send the email at most once a day, so nobody can flood an inbox.
  let mayEmail = !row.resend;
  if (!mayEmail) {
    const { data: again } = await db.rpc('hit_rate_limit', { p_key: `vote-mail:${email}:${handle}`, p_limit: 1, p_window_seconds: 86400 });
    mayEmail = again !== false;
  }
  if (mayEmail && !(await mailBudgetOk(db))) return json({ ok: false, error: "We're getting a lot of votes right now. Please try again in an hour." }, 503);
  if (mayEmail && row.token) {
    const candidate = [row.candidate_first_name, row.candidate_last_name].filter(Boolean).join(' ');
    try { await sendEmail(key, voteConfirmEmail(email, `${new URL(req.url).origin}/api/vote/confirm?t=${row.token}`, name, candidate)); }
    catch (e) { console.error('Vote email error', e); return json({ ok: false, error: "We couldn't send your confirmation email. Please try again." }, 502); }
  }
  return json({ ok: true, pending: true });
}
