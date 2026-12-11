// Waitlist sign-up.
// 1. Rate limits: max sign-ups per network per hour, and at most one reminder email per address per day.
// 2. Records the sign-up in Supabase with a personal invite code. Invites only count once the person confirms their email.
// 3. Double opt-in: new people get only a "Confirm your email" message. The welcome email, the Resend
//    mailing list and the team notification happen in /api/confirm once they click.
// Needs RESEND_API_KEY, RESEND_SEGMENT_ID and SUPABASE_SECRET_KEY.
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { promises as dns } from 'dns';
import { alreadyEmail, confirmEmail, sendEmail, SITE } from '@/lib/email';
import { addToMailingList } from '@/lib/resend-contact';
import { supabaseAdmin } from '@/lib/supabase/admin';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const json = (body: object, status = 200) => NextResponse.json(body, { status });
const FAIL = { ok: false, error: 'Something went wrong. Please try again.' };
// Throwaway inbox services: people use these to dodge confirmation.
const DISPOSABLE = new Set(('mailinator.com guerrillamail.com guerrillamail.net sharklasers.com grr.la 10minutemail.com 10minutemail.net temp-mail.org tempmail.com tempmail.net ' +
  'tempmailo.com tempr.email yopmail.com yopmail.net getnada.com nada.email dispostable.com trashmail.com trashmail.de mailnesia.com maildrop.cc ' +
  'throwawaymail.com fakeinbox.com emailondeck.com mintemail.com mohmal.com spamgourmet.com mailcatch.com moakt.com tmail.ws tmpmail.org tmpmail.net ' +
  'burnermail.io inboxkitten.com mail.tm mailpoof.com 33mail.com discard.email spambox.us example.com example.org example.net test.com').split(' '));
// Keyboard mash and placeholder names.
const JUNK_NAME = /^(test|testing|asdf\w*|qwerty\w*|zxcv\w*|aaa+|xxx+|abc|abcd|none|na|n\/a|fake|name|first ?name|nobody|anon|anonymous|hello|hi|me|user|admin|[^a-z\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff\u4e00-\u9fff]+)$/i;
// Random strings from bots ("Hdzmaxr"): 4+ consonants in a row, after folding real letter pairs
// (sch, ght, th, ch, tz, Polish rz/cz/sz…) into one sound, never happens in real names.
const CLUSTERS = /sch|tch|ght|ch|sh|th|ph|ck|wr|kn|rz|cz|sz|tz|ll|nn|ss|tt|rr/g;
const oddCluster = (n: string) => /[bcdfghjklmnpqrstvwxz]{4,}/.test(n.toLowerCase().replace(CLUSTERS, 'x'));
const isJunkName = (n: string) => !!n && (JUNK_NAME.test(n) || /(.)\1{3,}/i.test(n) || oddCluster(n));

// Does this domain actually receive email? Unknown domains are rejected; DNS hiccups let the sign-up through.
async function domainTakesMail(domain: string) {
  const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 2500));
  try {
    const mx = await Promise.race([dns.resolveMx(domain), timeout]);
    if (mx === 'timeout') return true;
    return mx.some((m) => m.exchange && m.exchange !== '.');
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENODATA') { // no MX record: mail falls back to the A record
      try { return (await dns.resolve4(domain)).length > 0; } catch { return false; }
    }
    return code !== 'ENOTFOUND';
  }
}

// Cloudflare Turnstile check. Skipped until TURNSTILE_SECRET_KEY is set in Vercel.
// Hard fail only when the pass is missing or forged (what bots send). A real pass that Cloudflare turns down
// for an innocent reason (expired, used twice, Cloudflare hiccup) is let through: double opt-in still means
// nothing reaches the mailing list until the person clicks the confirm link.
const BOT_CODES = new Set(['missing-input-response', 'invalid-input-response']);
async function humanCheck(token: string, ip: string): Promise<{ ok: boolean; code?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true };
  if (!token) return { ok: false, code: 'no-pass' };
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip: ip })
    });
    const d = await r.json();
    if (d.success) return { ok: true };
    const codes: string[] = d['error-codes'] || [];
    console.warn('Turnstile said no', codes.join(','));
    if (codes.length && codes.every((c) => !BOT_CODES.has(c))) return { ok: true };
    return { ok: false, code: codes[0] || 'rejected' };
  } catch (e) {
    console.error('Turnstile unreachable', e);
    return { ok: true }; // never lock real people out because Cloudflare had a blip
  }
}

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
