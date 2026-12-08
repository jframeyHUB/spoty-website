// Waitlist sign-up.
// 1. Records the sign-up in Supabase with a personal invite code, crediting whoever invited them (Founding Member at 3 invites).
// 2. Adds the email to Resend (Contacts → Waitlist segment) for newsletters.
// 3. Emails: welcome (with their invite link) + team notification for new people; a reminder for repeat sign-ups;
//    a "someone joined through your link" email to the inviter.
// Needs RESEND_API_KEY, RESEND_SEGMENT_ID and SUPABASE_SECRET_KEY.
import { NextResponse } from 'next/server';
import { welcomeEmail, alreadyEmail, inviterEmail, notifyEmail, sendEmail } from '@/lib/email';
import { supabaseAdmin } from '@/lib/supabase/admin';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const API = 'https://api.resend.com';
const json = (body: object, status = 200) => NextResponse.json(body, { status });
const FAIL = { ok: false, error: 'Something went wrong. Please try again.' };

type Joined = {
  ref_code: string; first_name: string | null; existing: boolean; invites: number; founding: boolean;
  inviter_email: string | null; inviter_name: string | null; inviter_code: string | null; inviter_invites: number | null; inviter_became_founding: boolean; inviter_number: number | null;
};

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const email = String(body.email || '').trim().toLowerCase();
  const firstName = String(body.first_name || '').trim().replace(/[<>]/g, '').slice(0, 40);
  const ref = String(body.ref || '').trim().toLowerCase();
  if (body.company_site) return json({ ok: true }); // honeypot
  if (!EMAIL_RE.test(email) || email.length > 254) return json({ ok: false, error: 'Please enter a valid email address.' }, 400);

  const key = process.env.RESEND_API_KEY;
  const segment = process.env.RESEND_SEGMENT_ID;
  if (!key || !segment) return json({ ok: false, fallback: true }, 503);

  const auth = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const post = (path: string, payload?: object) => fetch(API + path, { method: 'POST', headers: auth, body: payload ? JSON.stringify(payload) : undefined });
  const sendAll = async (mails: object[]) => {
    const sent = await Promise.allSettled(mails.map((m) => sendEmail(key, m)));
    sent.filter((s) => s.status === 'rejected').forEach((s) => console.error('Email error', (s as PromiseRejectedResult).reason));
  };

  try {
    // 1. Invite code + referral credit.
    let joined: Joined | null = null;
    const db = supabaseAdmin();
    if (db) {
      const { data, error } = await db.rpc('join_waitlist', { p_email: email, p_first_name: firstName || null, p_ref: /^[a-z0-9-]{3,24}$/.test(ref) ? ref : null });
      if (error) console.error('join_waitlist error', error.message);
      else joined = (data as Joined[])[0] || null;
    }
    const invite = joined ? { code: joined.ref_code, invites: joined.invites, founding: joined.founding } : null;

    // 2. Resend contact. Resend happily "creates" a contact that already exists, so look them up first.
    const lookup = await fetch(`${API}/contacts/${encodeURIComponent(email)}`, { headers: auth });
    const inResend = lookup.ok;
    if (lookup.status === 404) {
      const created = await post('/contacts', { email, first_name: firstName || undefined, unsubscribed: false, segments: [{ id: segment }] });
      if (!created.ok) { console.error('Resend create error', created.status, await created.text()); if (!joined) return json(FAIL, 502); }
    } else if (inResend) {
      const contact = await lookup.json().catch(() => ({}));
      if (contact.unsubscribed) {
        await fetch(`${API}/contacts/${encodeURIComponent(email)}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ unsubscribed: false }) }).catch((e) => console.error('Resubscribe error', e));
      }
      const added = await post(`/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segment)}`);
      if (!added.ok) console.error('Resend segment note', added.status, await added.text());
    } else {
      console.error('Resend lookup error', lookup.status, await lookup.text());
      if (!joined) return json(FAIL, 502);
    }

    // 3. Emails.
    const isNew = joined ? !joined.existing && !inResend : !inResend;
    const own = email === (process.env.NOTIFY_EMAIL || 'sales@spoty.club');
    const mails: object[] = [];
    if (isNew) {
      mails.push(welcomeEmail(email, invite), notifyEmail(email));
    } else {
      // Already signed up (or on the old list without an invite link yet): remind them, with their link.
      mails.push(alreadyEmail(email, invite));
      if (own) mails.push(welcomeEmail(email, invite)); // our own inbox gets both, to preview changes
    }
    if (joined?.inviter_email && joined.inviter_code) {
      mails.push(inviterEmail(joined.inviter_email, {
        code: joined.inviter_code, invites: joined.inviter_invites || 0, becameFounding: joined.inviter_became_founding, number: joined.inviter_number, joinerName: firstName || null
      }));
    }
    await sendAll(mails);

    return json({ ok: true, existing: !isNew, code: invite?.code || null, invites: invite?.invites || 0, founding: invite?.founding || false });
  } catch (err) {
    console.error('Waitlist error', err);
    return json(FAIL, 500);
  }
}
