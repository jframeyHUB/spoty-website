// Waitlist sign-up.
// 1. Rate limits: max sign-ups per network per hour, and at most one reminder email per address per day.
// 2. Records the sign-up in Supabase with a personal invite code. Invites only count once the person confirms their email.
// 3. Double opt-in: new people get only a "Confirm your email" message. The welcome email, the Resend
//    mailing list and the team notification happen in /api/confirm once they click.
// Needs RESEND_API_KEY, RESEND_SEGMENT_ID and SUPABASE_SECRET_KEY.
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { alreadyEmail, confirmEmail, sendEmail, SITE } from '@/lib/email';
import { addToMailingList } from '@/lib/resend-contact';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { EMAIL_RE, DISPOSABLE, isJunkName, domainTakesMail, humanCheck, mailBudgetOk } from '@/lib/antibot';

const json = (body: object, status = 200) => NextResponse.json(body, { status });
const FAIL = { ok: false, error: 'Something went wrong. Please try again.' };

const SIGNUPS_PER_HOUR = 20; // generous enough for a whole sales team on one office network

type Joined = { ref_code: string; first_name: string | null; existing: boolean; invites: number; founding: boolean; confirmed: boolean; confirm_token: string };

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const email = String(body.email || '').trim().toLowerCase();
  const firstName = String(body.first_name || '').trim().replace(/[<>]/g, '').slice(0, 40);
  const ref = String(body.ref || '').trim().toLowerCase();
  if (body.company_site) return json({ ok: true }); // honeypot
  if (!EMAIL_RE.test(email) || email.length > 254) return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
  // Bots submit the form instantly; people take a few seconds.
  // Our forms send the time the page opened; a missing or impossible value means a script, not a person.
  const openedMs = Number(body.t || 0), age = Date.now() - openedMs;
  if (!openedMs || age < 2500 || age > 86_400_000) return json({ ok: true });
  const clientIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const human = await humanCheck(String(body.token || ''), clientIp);
  if (!human.ok) return json({ ok: false, error: `We couldn't check you're human. Please refresh the page and try again. Still stuck? Email sales@spoty.club and we'll add you. (code: ${human.code})` }, 400);
  const domain = email.split('@')[1];
  if (DISPOSABLE.has(domain)) return json({ ok: false, error: 'Please use your real email address. Temporary inboxes can\'t confirm a spot.' }, 400);
  if (isJunkName(firstName)) return json({ ok: false, error: 'Please enter your real first name. Founding Members are listed by first name.' }, 400);
  if (!(await domainTakesMail(domain))) return json({ ok: false, error: `We can't find "${domain}". Please check your email address.` }, 400);

  const key = process.env.RESEND_API_KEY;
  const segment = process.env.RESEND_SEGMENT_ID;
  if (!key || !segment) return json({ ok: false, fallback: true }, 503);
  const db = supabaseAdmin();

  // 1. Rate limit by network (hashed, so no raw IP addresses are stored).
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const ipKey = 'ip:' + crypto.createHash('sha256').update(ip + (process.env.SUPABASE_SECRET_KEY || '')).digest('hex').slice(0, 32);
  if (db) {
    const { data: allowed } = await db.rpc('hit_rate_limit', { p_key: ipKey, p_limit: SIGNUPS_PER_HOUR, p_window_seconds: 3600 });
    if (allowed === false) return json({ ok: false, error: 'Too many sign-ups from this network. Please try again in an hour.' }, 429);
  }

  const sendAll = async (mails: object[]) => {
    const sent = await Promise.allSettled(mails.map((m) => sendEmail(key, m)));
    sent.filter((s) => s.status === 'rejected').forEach((s) => console.error('Email error', (s as PromiseRejectedResult).reason));
  };

  try {
    // 2. Invite code (the inviter is credited later, when this person confirms).
    let joined: Joined | null = null;
    if (db) {
      const { data, error } = await db.rpc('join_waitlist', { p_email: email, p_first_name: firstName || null, p_ref: /^[a-z0-9-]{3,24}$/.test(ref) ? ref : null });
      if (error) console.error('join_waitlist error', error.message);
      else joined = (data as Joined[])[0] || null;
    }
    const invite = joined ? { code: joined.ref_code, invites: joined.invites, founding: joined.founding } : null;
    const confirmUrl = joined && !joined.confirmed ? `${SITE}/api/confirm?t=${joined.confirm_token}` : null;

    if (!joined) return json(FAIL, 502);

    // 3. Double opt-in. Until someone clicks the confirm link they only ever get the short "Confirm your email"
    //    message: no welcome email, no mailing list, no notification. Bots and mistyped addresses stop here.
    const own = email === (process.env.NOTIFY_EMAIL || 'sales@spoty.club');
    const isNew = !joined.existing;
    // Repeat sign-ups: at most one email per address per day, so nobody can flood someone else's inbox.
    let mayEmail = isNew || own;
    if (!mayEmail && db) {
      const { data: allowed } = await db.rpc('hit_rate_limit', { p_key: 'mail:' + email, p_limit: 1, p_window_seconds: 86400 });
      mayEmail = allowed !== false;
    }
    const mails: object[] = [];
    if (mails.length === 0 && mayEmail && db && !(await mailBudgetOk(db))) return json({ ok: false, error: "We're getting a lot of sign-ups right now. Please try again in an hour." }, 503);
    if (!joined.confirmed) {
      if (mayEmail && confirmUrl) mails.push(confirmEmail(email, confirmUrl, joined.first_name || firstName || null));
    } else {
      // Already confirmed: make sure they're on the mailing list, and remind them they're in.
      await addToMailingList(key, segment, email, joined.first_name).catch((e) => console.error('Resend contact error', e));
      if (mayEmail) mails.push(alreadyEmail(email, invite, null));
    }
    await sendAll(mails);

    return json({
      ok: true, existing: !isNew, code: invite?.code || null, invites: invite?.invites || 0,
      founding: invite?.founding || false, confirmed: joined.confirmed
    });
  } catch (err) {
    console.error('Waitlist error', err);
    return json(FAIL, 500);
  }
}
