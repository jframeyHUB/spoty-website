// "Confirm my spot" link from the welcome email: /api/confirm?t=<token>
// Confirms the email, credits whoever invited them, emails the inviter, then shows the person their invite page.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { inviterEmail, sendEmail, SITE } from '@/lib/email';

type Confirmed = {
  ref_code: string; first_name: string | null; already: boolean; own_number: number | null;
  inviter_email: string | null; inviter_name: string | null; inviter_code: string | null; inviter_invites: number | null; inviter_number: number | null;
};

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('t') || '';
  const db = supabaseAdmin();
  if (!db || !/^[a-f0-9]{20,64}$/.test(token)) return NextResponse.redirect(`${SITE}/?confirm=invalid`, 302);

  const { data, error } = await db.rpc('confirm_waitlist', { p_token: token });
  const row = (data as Confirmed[] | null)?.[0];
  if (error || !row) {
    if (error) console.error('confirm_waitlist error', error.message);
    return NextResponse.redirect(`${SITE}/?confirm=invalid`, 302);
  }

  if (!row.already && row.inviter_email && row.inviter_code && process.env.RESEND_API_KEY) {
    await sendEmail(process.env.RESEND_API_KEY, inviterEmail(row.inviter_email, {
      code: row.inviter_code, invites: row.inviter_invites || 0, becameFounding: row.inviter_number != null,
      number: row.inviter_number, joinerName: row.first_name
    })).catch((e: unknown) => console.error('Inviter email error', e));
  }
  return NextResponse.redirect(`${SITE}/invite/${row.ref_code}?confirmed=1`, 302);
}
