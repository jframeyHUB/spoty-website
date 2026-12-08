// Admin only: give everyone who joined the waitlist before invite links existed their own link,
// and send them the "Become a Founding Member" email. GET = count only (dry run), POST = send.
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { foundingInviteEmail, sendEmail } from '@/lib/email';

export const maxDuration = 300;
const API = 'https://api.resend.com';

type Contact = { id: string; email: string; first_name: string | null; unsubscribed: boolean };

async function pending() {
  const key = process.env.RESEND_API_KEY!, segment = process.env.RESEND_SEGMENT_ID!;
  const db = supabaseAdmin();
  if (!key || !segment || !db) throw new Error('missing_config');

  // Everyone in the Resend waitlist segment, 100 at a time.
  const contacts: Contact[] = [];
  let after = '';
  for (let page = 0; page < 100; page++) {
    const r = await fetch(`${API}/segments/${encodeURIComponent(segment)}/contacts?limit=100${after ? `&after=${after}` : ''}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`resend_list ${r.status} ${await r.text()}`);
    const body = await r.json();
    contacts.push(...(body.data || []));
    if (!body.has_more || !body.data?.length) break;
    after = body.data[body.data.length - 1].id;
  }

  const { data: rows, error } = await db.from('waitlist').select('email');
  if (error) throw new Error(error.message);
  const have = new Set((rows || []).map((x: { email: string }) => x.email.toLowerCase()));
  const own = (process.env.NOTIFY_EMAIL || 'sales@spoty.club').toLowerCase();
  const todo = contacts.filter((c) => !c.unsubscribed && !have.has(c.email.toLowerCase())
    && !c.email.toLowerCase().endsWith('@example.com') && !c.email.toLowerCase().startsWith('sales+') && c.email.toLowerCase() !== own);
  return { key, db, total: contacts.length, todo };
}

async function requireAdmin() {
  const { profile } = await getSession();
  return Boolean(profile?.is_admin);
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ ok: false, error: 'Not allowed' }, { status: 403 });
  try {
    const { total, todo } = await pending();
    return NextResponse.json({ ok: true, total, toSend: todo.length });
  } catch (e) {
    console.error('invite-existing dry run', e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST() {
  if (!(await requireAdmin())) return NextResponse.json({ ok: false, error: 'Not allowed' }, { status: 403 });
  try {
    const { key, db, todo } = await pending();
    let sent = 0;
    const failed: string[] = [];
    for (const c of todo) {
      const { data, error } = await db.rpc('join_waitlist', { p_email: c.email, p_first_name: c.first_name || null, p_ref: null });
      const row = (data as { ref_code: string; invites: number; founding: boolean; confirmed: boolean; confirm_token: string }[] | null)?.[0];
      if (error || !row) { failed.push(c.email); continue; }
      // They signed up for real before confirmations existed, so they count as confirmed.
      if (!row.confirmed) await db.rpc('confirm_waitlist', { p_token: row.confirm_token });
      try {
        await sendEmail(key, foundingInviteEmail(c.email, { code: row.ref_code, invites: row.invites, founding: row.founding }, c.first_name));
        sent++;
      } catch (e) {
        console.error('send failed', c.email, e);
        failed.push(c.email);
      }
      await new Promise((r) => setTimeout(r, 600)); // stay under Resend's rate limit
    }
    return NextResponse.json({ ok: true, sent, failed: failed.length });
  } catch (e) {
    console.error('invite-existing send', e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
