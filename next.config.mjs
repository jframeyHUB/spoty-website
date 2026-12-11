/** @type {import('next').NextConfig} */
const security = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }
];

// Content Security Policy: only load scripts, styles, images and data from places SPOTY actually uses.
// Applied on the live site only, so local development and preview links aren't affected.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.supabase.co https://flagcdn.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'"
].join('; ');
if (process.env.VERCEL_ENV === 'production') security.push({ key: 'Content-Security-Policy', value: csp });

export default {
  images: { remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }] },
  async rewrites() {
    // The marketing homepage and privacy page stay as hand-written static HTML.
    return { beforeFiles: [{ source: '/', destination: '/home.html' }, { source: '/privacy', destination: '/privacy.html' }] };
  },
  async headers() {
    return [
      { source: '/(.*)', headers: security },
      { source: '/brand/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }
    ];
  }
};
