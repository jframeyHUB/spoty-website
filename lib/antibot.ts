// Shared checks that stop fake sign-ups and fake votes: throwaway inboxes, junk names, made-up domains, bots.
import crypto from 'crypto';
import { promises as dns } from 'dns';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Throwaway inbox services: people use these to dodge confirmation.
export const DISPOSABLE = new Set(('mailinator.com guerrillamail.com guerrillamail.net sharklasers.com grr.la 10minutemail.com 10minutemail.net temp-mail.org tempmail.com tempmail.net ' +
  'tempmailo.com tempr.email yopmail.com yopmail.net getnada.com nada.email dispostable.com trashmail.com trashmail.de mailnesia.com maildrop.cc ' +
  'throwawaymail.com fakeinbox.com emailondeck.com mintemail.com mohmal.com spamgourmet.com mailcatch.com moakt.com tmail.ws tmpmail.org tmpmail.net ' +
  'burnermail.io inboxkitten.com mail.tm mailpoof.com 33mail.com discard.email spambox.us example.com example.org example.net test.com').split(' '));
// Keyboard mash and placeholder names.
const JUNK_NAME = /^(test|testing|asdf\w*|qwerty\w*|zxcv\w*|aaa+|xxx+|abc|abcd|none|na|n\/a|fake|name|first ?name|nobody|anon|anonymous|hello|hi|me|user|admin|[^a-z\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff\u4e00-\u9fff]+)$/i;
// Random strings from bots ("Hdzmaxr"): 4+ consonants in a row, after folding real letter pairs
// (sch, ght, th, ch, tz, Polish rz/cz/sz…) into one sound, never happens in real names.
const CLUSTERS = /sch|tch|ght|ch|sh|th|ph|ck|wr|kn|rz|cz|sz|tz|ll|nn|ss|tt|rr/g;
const oddCluster = (n: string) => /[bcdfghjklmnpqrstvwxz]{4,}/.test(n.toLowerCase().replace(CLUSTERS, 'x'));
export const isJunkName = (n: string) => !!n && (JUNK_NAME.test(n) || /(.)\1{3,}/i.test(n) || oddCluster(n));

// Does this domain actually receive email? Unknown domains are rejected; DNS hiccups let the sign-up through.
export async function domainTakesMail(domain: string) {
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
export async function humanCheck(token: string, ip: string): Promise<{ ok: boolean; code?: string }> {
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
    // A wrong or missing secret means the check is NOT protecting anything: shout about it in the logs.
    if (codes.some((c) => c.includes('secret'))) console.error('TURNSTILE MISCONFIGURED: the TURNSTILE_SECRET_KEY in Vercel does not match the Cloudflare widget. Bots are not being blocked.', codes.join(','));
    else console.warn('Turnstile said no', codes.join(','));
    if (codes.length && codes.every((c) => !BOT_CODES.has(c))) return { ok: true };
    return { ok: false, code: codes[0] || 'rejected' };
  } catch (e) {
    console.error('Turnstile unreachable', e);
    return { ok: true }; // never lock real people out because Cloudflare had a blip
  }
}

// Hashed network key for rate limits, so no raw IP addresses are stored.
export function ipKey(req: Request, prefix = 'ip:') {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  return prefix + crypto.createHash('sha256').update(ip + (process.env.SUPABASE_SECRET_KEY || '')).digest('hex').slice(0, 32);
}

// Site-wide email budget: a circuit breaker so nobody can use SPOTY to send thousands of emails,
// even from many networks at once. Counts every confirm email (waitlist and votes) across the whole site.
// Raise MAIL_PER_HOUR in Vercel when real traffic needs it (and the Resend plan allows it).
type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown }> };
export async function mailBudgetOk(db: RpcClient) {
  const limit = Number(process.env.MAIL_PER_HOUR) || 150;
  const { data } = await db.rpc('hit_rate_limit', { p_key: 'global:mail-hour', p_limit: limit, p_window_seconds: 3600 });
  if (data === false) console.error(`Email budget reached: more than ${limit} emails this hour. Possible abuse. Sending paused until the hour resets.`);
  return data !== false;
}
