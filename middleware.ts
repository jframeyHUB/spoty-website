import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Keeps the Supabase sign-in session fresh and sends signed-out visitors to /login for member-only pages.
const MEMBERS_ONLY = ['/onboarding', '/get-votes', '/notifications', '/profile', '/settings', '/admin'];

// Until launch, the live site (spoty.club) only shows the homepage, waitlist and invite pages.
// The app is open on preview links and locally, and on spoty.club once APP_OPEN=true is set in Vercel.
const APP_OPEN = process.env.APP_OPEN === 'true' || process.env.VERCEL_ENV !== 'production';
// Sign-in and Admin stay reachable so the owner can use the admin panel on the live site.
const ALWAYS_OPEN = ['/founding', '/invite/', '/privacy', '/rules', '/login', '/auth/', '/admin'];

export async function middleware(request: NextRequest) {
  const path0 = request.nextUrl.pathname;
  if (!APP_OPEN && !ALWAYS_OPEN.some((p) => path0.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  if (!user && MEMBERS_ONLY.some((p) => path === p || path.startsWith(p + '/'))) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Skip static files, the marketing homepage and the email/waitlist API.
  matcher: ['/((?!_next/|assets/|brand/|api/|favicon.ico|home.html|privacy.html|styles.css|script.js|turnstile.js|leaderboard.js|$).*)']
};
