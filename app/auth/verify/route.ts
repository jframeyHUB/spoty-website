// Checks the emailed sign-in code on the server, so the session cookie is set before the next page loads.
import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export async function POST(req: Request) {
  const { email, token, next } = await req.json().catch(() => ({}));
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanToken = String(token || '').replace(/\D/g, '');
  if (!cleanEmail || cleanToken.length < 6 || cleanToken.length > 8) {
    return NextResponse.json({ ok: false, error: 'Enter the 6-digit code from your email.' }, { status: 400 });
  }

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: 'email' });
  if (error || !data.user) {
    console.error('Verify code error', error?.status, error?.message);
    return NextResponse.json({ ok: false, error: 'That code is wrong or has expired. Check the latest email, or send a new code.' }, { status: 400 });
  }

  const { data: profile } = await supabase.from('profiles').select('id').eq('id', data.user.id).maybeSingle();
  const safeNext = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/leaderboard';
  const to = profile ? safeNext : `/onboarding${safeNext !== '/leaderboard' ? `?next=${encodeURIComponent(safeNext)}` : ''}`;
  return NextResponse.json({ ok: true, to });
}
