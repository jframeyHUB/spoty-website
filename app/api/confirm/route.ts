// "Confirm my spot" link from the welcome email: /api/confirm?t=<token>
// Confirms the email (double opt-in), then: adds them to the mailing list, sends the welcome email,
// notifies the team, credits and emails whoever invited them, and shows the person their invite page.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { inviterEmail, welcomeEmail, notifyEmail, sendEmail, SITE } from '@/lib/email';
import { addToMailingList } from '@/lib/resend-contact';

type Confirmed = {
  ref_code: string; first_name: string | null; already: boolean; own_number: number | null;
  inviter_email: string | null; inviter_name: string | null; inviter_code: string | null; inviter_invites: number | null; inviter_number: number | null;
};

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('t') || '';
  const db = supabaseAdmin();
  if (!db || !/^[a-f0-9]{20,64}$/.test(token)) return NextResponse.redirect(`${SITE}/?confirm=invalid`, 302);

  const { data: person } = await db.from('waitlist').select('email, first_name').eq('confirm_token', token).maybeSingle();
  const { data, error } = await db.rpc('confirm_waitlist', { p_token: token });
  const row = (data as Confirmed[] | null)?.[0];
  if (error || !row) {
    if (error) console.error('confirm_waitlist error', error.message);
    return NextResponse.redirect(`${SITE}/?confirm=invalid`, 302);
  }

  const key = process.env.RESEND_API_KEY, segment = process.env.RESEND_SEGMENT_ID;
  if (!row.already && person?.email && key) {
    const name = person.first_name || row.first_name;
    if (segment) await addToMailingList(key, segment, person.email, name).catch((e) => console.error('Resend contact error', e));
    const invite = { code: row.ref_code, invites: 0, founding: row.own_number != null };
    await Promise.allSettled([sendEmail(key, welcomeEmail(person.email, invite, null)), sendEmail(key, notifyEmail(person.email, name))])
      .then((r) => r.filter((x) => x.status === 'rejected').forEach((x) => console.error('Email error', (x as PromiseRejectedResult).reason)));
  }

  if (!row.already && row.inviter_email && row.inviter_code && key) {
    await sendEmail(key, inviterEmail(row.inviter_email, {
      code: row.inviter_code, invites: row.inviter_invites || 0, becameFounding: row.inviter_number != null,
      number: row.inviter_number, joinerName: row.first_name
    })).catch((e: unknown) => console.error('Inviter email error', e));
  }
  return NextResponse.redirect(`${SITE}/invite/${row.ref_code}?confirmed=1`, 302);
}
