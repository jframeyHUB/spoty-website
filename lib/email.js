// Shared email helpers for the SPOTY website functions.
// Used by the waitlist and unsubscribe routes in app/api.

import crypto from 'crypto';

const SITE = 'https://www.spoty.club';
const FROM = 'SPOTY <hello@spoty.club>';
const NOTIFY_FROM = 'SPOTY Waitlist <notifications@spoty.club>';
const REPLY_TO = 'sales@spoty.club';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Signed unsubscribe link, so nobody can unsubscribe other people by guessing URLs.
function unsubToken(email, secret = process.env.UNSUBSCRIBE_SECRET || process.env.RESEND_API_KEY || '') {
  return crypto.createHmac('sha256', secret).update(email.toLowerCase()).digest('hex').slice(0, 32);
}
function unsubUrl(email) {
  return `${SITE}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${unsubToken(email)}`;
}
function validToken(email, token) {
  const b = Buffer.from(String(token || ''));
  // Links signed with either secret stay valid, so adding UNSUBSCRIBE_SECRET later doesn't break old emails.
  const secrets = [process.env.UNSUBSCRIBE_SECRET, process.env.RESEND_API_KEY].filter(Boolean);
  return secrets.some((sec) => { const a = Buffer.from(unsubToken(email, sec)); return a.length === b.length && crypto.timingSafeEqual(a, b); });
}

// ---------- Personal invite link block (navy box), used in the welcome and reminder emails ----------
const inviteUrl = (code) => `https://spoty.club/?ref=${code}`;
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
function inviteBlock(invite) {
  if (!invite || !invite.code) return '';
  const link = inviteUrl(invite.code);
  const n = invite.invites || 0;
  const gold = (t) => `<b style="color:#F4D58A;">${t}</b>`;
  const progress = invite.founding
    ? `${gold("You're a Founding Member.")} Keep inviting to climb the top recruiters board.`
    : `Invite ${gold('3 salespeople')} and you become a ${gold('Founding Member')}: a badge on your SPOTY profile for life. Only the first 1,000 get it.${n ? ` You've invited ${gold(n)} so far.` : ''}`;
  const wa = encodeURIComponent(`I've just joined SPOTY, the Sales Person of the Year awards. Get on the list: ${link}`);
  const btn = 'display:inline-block;background:#C9971C;color:#0F2742;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:999px;margin:0 8px 8px 0;';
  return `
  <tr><td style="padding:24px 36px 0 36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0F2742;border-radius:10px;border-top:3px solid #C9971C;"><tr><td style="padding:22px;font-family:${SANS};font-size:15px;line-height:22px;color:#DCE4EF;">
      <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:2px;font-weight:700;color:#F4D58A;text-transform:uppercase;">Your personal invite link</p>
      <p style="margin:0 0 14px 0;">${progress}</p>
      <p style="margin:0 0 14px 0;"><a href="${link}" style="display:inline-block;background:#FFFFFF;color:#0F2742;font-weight:700;text-decoration:none;padding:10px 16px;border-radius:999px;">${esc(link.replace('https://', ''))}</a></p>
      <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}" style="${btn}">Share on LinkedIn</a>
      <a href="https://wa.me/?text=${wa}" style="${btn}">WhatsApp</a>
      <a href="${SITE}/invite/${invite.code}" style="display:inline-block;color:#F4D58A;font-weight:700;text-decoration:none;padding:10px 4px;">See your progress →</a>
    </td></tr></table>
  </td></tr>`;
}
// Big "Confirm your spot" button: invites only count once the email is confirmed.
function confirmBlock(url) {
  if (!url) return '';
  return `
  <tr><td style="padding:26px 36px 0 36px;font-family:${SANS};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FBF6E8;border:1px solid #EBD9A6;border-radius:10px;"><tr><td style="padding:20px 22px;font-size:15px;line-height:22px;color:#1B1F24;">
      <b>One last step: confirm your email.</b><br>
      <span style="color:#4A5563;">It keeps SPOTY free of fake sign-ups. If someone invited you, this is what gives them the credit.</span>
      <div style="margin-top:14px;"><a href="${url}" style="display:inline-block;background:#0F2742;color:#FFFFFF;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:999px;">Confirm my spot</a></div>
    </td></tr></table>
  </td></tr>`;
}
const confirmText = (url) => (url ? `
CONFIRM YOUR EMAIL (one click): ${url}
` : '');

const inviteText = (invite) => (invite && invite.code
  ? `\nYOUR PERSONAL INVITE LINK\n${inviteUrl(invite.code)}\nInvite 3 salespeople to become a Founding Member (first 1,000 only). Progress: ${SITE}/invite/${invite.code}\n`
  : '');

// ---------- Welcome email (to the person who signed up) ----------
function welcomeEmail(email, invite, confirmUrl) {
  const unsub = unsubUrl(email);
  const subject = "Welcome to SPOTY. You're on the list for 2027";
  const preheader = 'The global awards for salespeople. Here is what happens next.';
  const navy = '#0F2742', gold = '#C9971C', goldLight = '#F4D58A', ink = '#1B1F24', muted = '#4A5563', line = '#E2E5E9';
  const serif = "Georgia, 'Times New Roman', serif";
  const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  const step = (n, title, body) => `
<tr><td style="padding:0 0 18px 0;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="top" style="width:36px;"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:${navy};color:${goldLight};font-family:${sans};font-size:14px;font-weight:700;text-align:center;">${n}</div></td>
    <td valign="top" style="font-family:${sans};font-size:15px;line-height:22px;color:${muted};"><b style="color:${ink};">${title}</b><br>${body}</td>
  </tr></table>
</td></tr>`;

  const award = (name, what, prize) => `
<tr><td style="padding:10px 0;border-top:1px solid ${line};font-family:${sans};font-size:14px;line-height:20px;color:${muted};">
  <span style="font-family:${serif};font-size:17px;font-weight:bold;color:${navy};">${name}</span><br>${what} <span style="color:#6B4E00;font-weight:600;">· ${prize}</span>
</td></tr>`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">

  <tr><td style="background:${navy};border-top:4px solid ${gold};padding:32px 36px 36px 36px;">
    <img src="${SITE}/assets/email/spoty-logo.png?v=2" width="200" height="74" alt="SPOTY" style="display:block;width:200px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;">
    <p style="margin:30px 0 8px 0;font-family:${sans};font-size:12px;letter-spacing:2px;font-weight:700;color:${goldLight};text-transform:uppercase;">Welcome to SPOTY</p>
    <h1 style="margin:0;font-family:${sans};font-size:34px;line-height:40px;font-weight:800;color:#FFFFFF;">Sell me this <s style="color:#8FA0B8;text-decoration-color:${gold};">pen</s> <span style="color:${goldLight};">vote.</span></h1>
    <p style="margin:14px 0 0 0;font-family:${sans};font-size:16px;line-height:24px;color:#DCE4EF;">Thanks for joining SPOTY, the global awards for salespeople. You'll be one of the first in when we open.</p>
  </td></tr>

  <tr><td style="padding:32px 36px 8px 36px;">
    <h2 style="margin:0 0 18px 0;font-family:${serif};font-size:22px;font-weight:bold;color:${navy};">What happens next</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${step(1, 'We open the doors', "We'll email you the moment SPOTY launches, before anyone else.")}
      ${step(2, 'Create your free profile', 'It takes two minutes. At launch, every member gets the SPOTY member insignia and a personalised LinkedIn banner with their vote link.')}
      ${step(3, 'Get your votes in', 'Share your link with the people who have seen you sell. Climb the global, national and age leaderboards.')}
    </table>
  </td></tr>

  <tr><td style="padding:8px 36px 8px 36px;">
    <h2 style="margin:0 0 6px 0;font-family:${serif};font-size:22px;font-weight:bold;color:${navy};">What you could win</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${award('The Wolf', 'Most votes in the world.', 'Trophy and framed A4 certificate')}
      ${award('Youngest &amp; Oldest in the World', 'The youngest and oldest salesperson in SPOTY.', 'Trophy and framed A4 certificate')}
      ${award('President', 'Most votes in your country.', 'Digital certificate')}
      ${award('Prime Closer', 'Most votes for your age, worldwide.', 'Digital certificate')}
    </table>
    <p style="margin:14px 0 0 0;font-family:${sans};font-size:14px;line-height:20px;color:${muted};">Voting closes at midnight (UK time) on 31 December 2027. Winners are revealed at the SPOTY awards night in January 2028.</p>
  </td></tr>

${confirmBlock(confirmUrl)}
${inviteBlock(invite)}
  <tr><td style="padding:24px 36px 32px 36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FBF6E8;border:1px solid #EBD9A6;border-radius:10px;"><tr><td style="padding:20px 22px;font-family:${sans};font-size:15px;line-height:22px;color:${ink};">
      <h2 style="margin:0 0 6px 0;font-family:${serif};font-size:22px;font-weight:bold;color:${navy};">Tell your network you're in</h2>
      Let people know you're going for Sales Person of the Year. Here's a LinkedIn banner and a post image, ready to use.
      <a href="${SITE}/assets/share/spoty-post.png"><img src="${SITE}/assets/share/spoty-post.png" width="240" alt="I'm going for Sales Person of the Year 2027. Sell me this vote. spoty.club" style="display:block;width:240px;max-width:100%;height:auto;border:0;border-radius:6px;margin:16px 0 4px 0;"></a>
      <div style="margin-top:14px;">
        <a href="https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.spoty.club" style="display:inline-block;background:${gold};color:${navy};font-family:${sans};font-size:15px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px;margin:0 8px 8px 0;">Share on LinkedIn</a>
        <a href="${SITE}/assets/share/spoty-linkedin-banner.png" style="display:inline-block;background:#FFFFFF;color:${navy};border:1px solid #D9C48A;font-family:${sans};font-size:15px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:999px;margin:0 8px 8px 0;">Get the banner</a>
        <a href="${SITE}/assets/share/spoty-post.png" style="display:inline-block;background:#FFFFFF;color:${navy};border:1px solid #D9C48A;font-family:${sans};font-size:15px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:999px;margin:0 0 8px 0;">Get the post image</a>
      </div>
      <p style="margin:10px 0 0 0;font-size:14px;line-height:20px;color:${muted};">When SPOTY launches, every member gets their own <b style="color:${ink};">personalised LinkedIn banner</b> with their name and vote link. Know a great salesperson? Send them to spoty.club so they can compete too.</p>
    </td></tr></table>
  </td></tr>

  <tr><td style="background:#F8F9FB;border-top:1px solid ${line};padding:22px 36px;font-family:${sans};font-size:12px;line-height:18px;color:#6B7280;">
    <img src="${SITE}/assets/email/spoty-mark.png?v=2" width="28" alt="" style="display:block;width:28px;height:auto;border:0;margin-bottom:10px;">
    You're receiving this because ${esc(email)} joined the SPOTY waitlist at spoty.club.<br>
    Questions? Just reply, or email <a href="mailto:sales@spoty.club" style="color:#6B7280;">sales@spoty.club</a>.<br>
    <a href="${unsub}" style="color:#6B7280;">Unsubscribe</a> · <a href="${SITE}/privacy" style="color:#6B7280;">Privacy</a>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;

  const text = `Welcome to SPOTY. You're on the list for 2027

Sell me this pen vote.

Thanks for joining SPOTY, the global awards for salespeople. You'll be one of the first in when we open.

WHAT HAPPENS NEXT
1. We open the doors: we'll email you the moment SPOTY launches.
2. Create your free profile: it takes two minutes. At launch, every member gets the SPOTY member insignia and a personalised LinkedIn banner with their vote link.
3. Get your votes in: share your link with the people who have seen you sell.

WHAT YOU COULD WIN
- The Wolf: most votes in the world (trophy and framed A4 certificate)
- Youngest & Oldest in the World (trophy and framed A4 certificate)
- President: most votes in your country (digital certificate)
- Prime Closer: most votes for your age, worldwide (digital certificate)

Voting closes at midnight (UK time) on 31 December 2027. Winners are revealed in January 2028.

${confirmText(confirmUrl)}${inviteText(invite)}
TELL YOUR NETWORK YOU'RE IN
LinkedIn banner: https://www.spoty.club/assets/share/spoty-linkedin-banner.png
Post image: https://www.spoty.club/assets/share/spoty-post.png
When SPOTY launches, every member gets their own personalised LinkedIn banner with their name and vote link.

Know a great salesperson? Send them to https://www.spoty.club so they can compete too.

Questions? Reply to this email or write to sales@spoty.club.
Unsubscribe: ${unsub}
`;

  return {
    from: FROM, to: [email], reply_to: REPLY_TO, subject, html, text,
    headers: { 'List-Unsubscribe': `<${unsub}>, <mailto:sales@spoty.club?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

// ---------- "You're already on the list" (someone signs up again with the same email) ----------
function alreadyEmail(email, invite, confirmUrl) {
  const unsub = unsubUrl(email);
  const subject = "You're already on the SPOTY list";
  const navy = '#0F2742', gold = '#C9971C', goldLight = '#F4D58A', ink = '#1B1F24', muted = '#4A5563', line = '#E2E5E9';
  const serif = "Georgia, 'Times New Roman', serif";
  const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Good news: your spot is saved. Nothing else to do.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
  <tr><td style="background:${navy};border-top:4px solid ${gold};padding:32px 36px 34px 36px;">
    <img src="${SITE}/assets/email/spoty-logo.png?v=2" width="200" height="74" alt="SPOTY" style="display:block;width:200px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;">
    <p style="margin:30px 0 8px 0;font-family:${sans};font-size:12px;letter-spacing:2px;font-weight:700;color:${goldLight};text-transform:uppercase;">Welcome back</p>
    <h1 style="margin:0;font-family:${sans};font-size:30px;line-height:36px;font-weight:800;color:#FFFFFF;">You're already on the list.</h1>
    <p style="margin:14px 0 0 0;font-family:${sans};font-size:16px;line-height:24px;color:#DCE4EF;">Someone (hopefully you) just tried to join SPOTY with ${esc(email)}. Your spot is already saved, so there's nothing else to do.</p>
  </td></tr>
  <tr><td style="padding:30px 36px 8px 36px;font-family:${sans};font-size:15px;line-height:22px;color:${muted};">
    <h2 style="margin:0 0 10px 0;font-family:${serif};font-size:22px;font-weight:bold;color:${navy};">What happens now</h2>
    We'll email you the moment SPOTY launches, before anyone else. You'll create your free profile, get your SPOTY member insignia and personalised LinkedIn banner, and start collecting votes.
    <p style="margin:12px 0 0 0;">Voting closes at midnight (UK time) on 31 December 2027.</p>
  </td></tr>
${confirmBlock(confirmUrl)}
${inviteBlock(invite)}
  <tr><td style="padding:22px 36px 32px 36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FBF6E8;border:1px solid #EBD9A6;border-radius:10px;"><tr><td style="padding:20px 22px;font-family:${sans};font-size:15px;line-height:22px;color:${ink};">
      <b>While you wait:</b> tell your network you're going for Sales Person of the Year.
      <div style="margin-top:14px;">
        <a href="https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.spoty.club" style="display:inline-block;background:${gold};color:${navy};font-family:${sans};font-size:15px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px;margin:0 8px 8px 0;">Share on LinkedIn</a>
        <a href="${SITE}/assets/share/spoty-linkedin-banner.png" style="display:inline-block;background:#FFFFFF;color:${navy};border:1px solid #D9C48A;font-family:${sans};font-size:15px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:999px;margin:0 0 8px 0;">Get the banner</a>
      </div>
    </td></tr></table>
  </td></tr>
  <tr><td style="background:#F8F9FB;border-top:1px solid ${line};padding:22px 36px;font-family:${sans};font-size:12px;line-height:18px;color:#6B7280;">
    <img src="${SITE}/assets/email/spoty-mark.png?v=2" width="28" alt="" style="display:block;width:28px;height:auto;border:0;margin-bottom:10px;">
    Didn't try to sign up? You can ignore this email. Questions? Reply, or email <a href="mailto:sales@spoty.club" style="color:#6B7280;">sales@spoty.club</a>.<br>
    <a href="${unsub}" style="color:#6B7280;">Unsubscribe</a> · <a href="${SITE}/privacy" style="color:#6B7280;">Privacy</a>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `You're already on the SPOTY list

Someone (hopefully you) just tried to join SPOTY with ${email}. Your spot is already saved, so there's nothing else to do.

We'll email you the moment SPOTY launches. You'll create your free profile, get your SPOTY member insignia and personalised LinkedIn banner, and start collecting votes. Voting closes at midnight (UK time) on 31 December 2027.

${confirmText(confirmUrl)}${inviteText(invite)}
Tell your network: https://www.spoty.club
LinkedIn banner: https://www.spoty.club/assets/share/spoty-linkedin-banner.png

Didn't try to sign up? You can ignore this email.
Unsubscribe: ${unsub}
`;
  return {
    from: FROM, to: [email], reply_to: REPLY_TO, subject, html, text,
    headers: { 'List-Unsubscribe': `<${unsub}>, <mailto:sales@spoty.club?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

// ---------- One-off: existing waitlist members get their invite link ----------
function foundingInviteEmail(email, invite, firstName) {
  const unsub = unsubUrl(email);
  const subject = 'Become a SPOTY Founding Member 🏆';
  const hi = firstName ? `Hi ${esc(firstName)},` : 'Hi,';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">You were one of the first. Now get the badge to prove it.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
  <tr><td style="background:#0F2742;border-top:4px solid #C9971C;padding:30px 36px 32px 36px;">
    <img src="${SITE}/assets/email/spoty-logo.png?v=2" width="200" height="74" alt="SPOTY" style="display:block;width:200px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;">
    <p style="margin:28px 0 8px 0;font-family:${SANS};font-size:12px;letter-spacing:2px;font-weight:700;color:#F4D58A;text-transform:uppercase;">New for early sign-ups</p>
    <h1 style="margin:0;font-family:${SANS};font-size:30px;line-height:36px;font-weight:800;color:#FFFFFF;">Become a Founding Member.</h1>
    <p style="margin:14px 0 0 0;font-family:${SANS};font-size:16px;line-height:24px;color:#DCE4EF;">${hi} you were one of the first salespeople on the SPOTY list. Now you can get the badge to prove it.</p>
  </td></tr>
  <tr><td style="padding:28px 36px 4px 36px;font-family:${SANS};font-size:16px;line-height:24px;color:#4A5563;">
    <p style="margin:0 0 12px 0;"><b style="color:#1B1F24;">Invite 3 salespeople</b> with your personal link below, and you become a <b style="color:#1B1F24;">SPOTY Founding Member</b>: a gold badge next to your name on every leaderboard, for life.</p>
    <p style="margin:0;">Only the <b style="color:#1B1F24;">first 1,000</b> get it. Every time someone joins through your link, we'll email you.</p>
  </td></tr>
  ${inviteBlock(invite)}
  <tr><td style="padding:24px 36px 30px 36px;font-family:${SANS};font-size:14px;line-height:20px;color:#6B7280;">
    SPOTY opens in January 2027. Voting closes at midnight (UK time) on 31 December 2027.
  </td></tr>
  <tr><td style="background:#F8F9FB;border-top:1px solid #E2E5E9;padding:20px 36px;font-family:${SANS};font-size:12px;line-height:18px;color:#6B7280;">
    You're receiving this because ${esc(email)} joined the SPOTY waitlist. Questions? Just reply.<br>
    <a href="${unsub}" style="color:#6B7280;">Unsubscribe</a> · <a href="${SITE}/privacy" style="color:#6B7280;">Privacy</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = `${hi.replace(/<[^>]+>/g, '')} you were one of the first salespeople on the SPOTY list.\n\nInvite 3 salespeople with your personal link and become a SPOTY Founding Member: a gold badge on your profile for life. First 1,000 only.\n${inviteText(invite)}\nUnsubscribe: ${unsub}\n`;
  return {
    from: FROM, to: [email], reply_to: REPLY_TO, subject, html, text,
    headers: { 'List-Unsubscribe': `<${unsub}>, <mailto:sales@spoty.club?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

// ---------- "Someone joined through your link" (to the inviter) ----------
function inviterEmail(to, inv) {
  const unsub = unsubUrl(to);
  const name = inv.joinerName || 'A salesperson';
  const n = inv.invites || 0;
  const left = Math.max(0, 3 - n);
  const num = inv.number ? `#${String(inv.number).padStart(3, '0')}` : '';
  const subject = inv.becameFounding ? `You're SPOTY Founding Member ${num} 🏆`.replace('  ', ' ') : `${name} just joined SPOTY through your link`;
  const line = inv.becameFounding
    ? "That's 3 salespeople you've brought to SPOTY, so you're now a <b>Founding Member</b>${num ? ` <b>${num}</b>` : ''}. You're on the Wall of Founding Members at spoty.club/founding, and you'll get the Founding Member badge on your profile for life when SPOTY opens. Keep inviting to climb the top recruiters board."
    : `That's <b>${n} of 3</b>. Invite ${left} more ${left === 1 ? 'salesperson' : 'salespeople'} to become a <b>Founding Member</b> (first 1,000 only).`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
  <tr><td style="background:#0F2742;border-top:4px solid #C9971C;padding:26px 32px;"><img src="${SITE}/assets/email/spoty-logo.png?v=2" width="170" height="63" alt="SPOTY" style="display:block;width:170px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;"></td></tr>
  <tr><td style="padding:30px 32px;font-family:${SANS};font-size:16px;line-height:24px;color:#1B1F24;">
    <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:2px;font-weight:700;color:#6B4E00;text-transform:uppercase;">${inv.becameFounding ? 'Founding Member' : 'New sign-up from your link'}</p>
    <h1 style="margin:0 0 14px 0;font-size:24px;line-height:30px;">${inv.becameFounding ? (num ? `You're Founding Member ${num}.` : 'You did it. Welcome to the first 1,000.') : `${esc(name)} just joined SPOTY.`}</h1>
    <p style="margin:0 0 18px 0;color:#4A5563;">${line}</p>
    <a href="${SITE}/invite/${inv.code}" style="display:inline-block;background:#C9971C;color:#0F2742;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px;">See your progress</a>
    <p style="margin:18px 0 0 0;font-size:14px;color:#6B7280;">Your link: <a href="${inviteUrl(inv.code)}" style="color:#0F2742;">${inviteUrl(inv.code).replace('https://', '')}</a></p>
  </td></tr>
  <tr><td style="background:#F8F9FB;border-top:1px solid #E2E5E9;padding:18px 32px;font-family:${SANS};font-size:12px;color:#6B7280;">
    You're getting this because you joined the SPOTY waitlist. <a href="${unsub}" style="color:#6B7280;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = `${inv.becameFounding ? "You're a SPOTY Founding Member!" : `${name} just joined SPOTY through your link.`}\n\n${line.replace(/<[^>]+>/g, '')}\n\nYour progress: ${SITE}/invite/${inv.code}\nYour link: ${inviteUrl(inv.code)}\n\nUnsubscribe: ${unsub}\n`;
  return {
    from: FROM, to: [to], reply_to: REPLY_TO, subject, html, text,
    headers: { 'List-Unsubscribe': `<${unsub}>, <mailto:sales@spoty.club?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

// ---------- Confirm your email (the only email before someone confirms: double opt-in) ----------
function confirmEmail(email, confirmUrl, firstName) {
  const subject = 'Confirm your email to join SPOTY';
  const navy = '#0F2742', gold = '#C9971C', goldLight = '#F4D58A', muted = '#4A5563', line = '#E2E5E9';
  const hi = firstName ? `Hi ${esc(firstName)}, one click` : 'One click';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">One click and your SPOTY spot is saved.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
  <tr><td style="background:${navy};border-top:4px solid ${gold};padding:32px 36px 34px 36px;">
    <img src="${SITE}/assets/email/spoty-logo.png?v=2" width="200" height="74" alt="SPOTY" style="display:block;width:200px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;">
    <h1 style="margin:30px 0 0 0;font-family:${SANS};font-size:30px;line-height:36px;font-weight:800;color:#FFFFFF;">Confirm your email</h1>
    <p style="margin:12px 0 0 0;font-family:${SANS};font-size:16px;line-height:24px;color:#DCE4EF;">${hi} saves your spot on SPOTY, the global awards for salespeople.</p>
  </td></tr>
  <tr><td style="padding:32px 36px 10px 36px;font-family:${SANS};font-size:15px;line-height:22px;color:${muted};">
    <a href="${confirmUrl}" style="display:inline-block;background:${gold};color:${navy};font-weight:700;font-size:17px;text-decoration:none;padding:15px 32px;border-radius:999px;">Confirm my spot</a>
    <p style="margin:22px 0 0 0;">If someone invited you, confirming is also what gives them the credit.</p>
  </td></tr>
  <tr><td style="padding:18px 36px 30px 36px;font-family:${SANS};font-size:13px;line-height:19px;color:#6B7280;">
    Button not working? Copy this link into your browser:<br><a href="${confirmUrl}" style="color:#6B7280;word-break:break-all;">${confirmUrl}</a>
  </td></tr>
  <tr><td style="background:#F8F9FB;border-top:1px solid ${line};padding:22px 36px;font-family:${SANS};font-size:12px;line-height:18px;color:#6B7280;">
    <b>Didn't sign up?</b> Someone may have typed your address by mistake. Just ignore this email: you won't be added and we won't email you again.<br>
    Questions? Email <a href="mailto:sales@spoty.club" style="color:#6B7280;">sales@spoty.club</a> · <a href="${SITE}/privacy" style="color:#6B7280;">Privacy</a>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `Confirm your email to join SPOTY

${firstName ? 'Hi ' + firstName + ', one click' : 'One click'} saves your spot on SPOTY, the global awards for salespeople:
${confirmUrl}

If someone invited you, confirming is also what gives them the credit.

Didn't sign up? Ignore this email: you won't be added and we won't email you again.
`;
  return { from: FROM, to: [email], reply_to: REPLY_TO, subject, html, text };
}

// ---------- Confirm your vote (public voters: the vote counts when they click) ----------
function voteConfirmEmail(email, confirmUrl, voterName, candidate) {
  const subject = `Confirm your vote for ${candidate}`;
  const navy = '#0F2742', gold = '#C9971C', muted = '#4A5563', line = '#E2E5E9';
  const hi = voterName ? `Hi ${esc(voterName)}, one click` : 'One click';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">One click and your vote for ${esc(candidate)} counts.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
  <tr><td style="background:${navy};border-top:4px solid ${gold};padding:32px 36px 34px 36px;">
    <img src="${SITE}/assets/email/spoty-logo.png?v=2" width="200" height="74" alt="SPOTY" style="display:block;width:200px;height:auto;border:0;color:#C9971C;font-family:Georgia,serif;font-size:26px;font-weight:bold;letter-spacing:3px;">
    <h1 style="margin:30px 0 0 0;font-family:${SANS};font-size:30px;line-height:36px;font-weight:800;color:#FFFFFF;">Confirm your vote for ${esc(candidate)}</h1>
    <p style="margin:12px 0 0 0;font-family:${SANS};font-size:16px;line-height:24px;color:#DCE4EF;">${hi} and your vote counts towards Sales Person of the Year 2027. Voting is free.</p>
  </td></tr>
  <tr><td style="padding:32px 36px 10px 36px;font-family:${SANS};font-size:15px;line-height:22px;color:${muted};">
    <a href="${confirmUrl}" style="display:inline-block;background:${gold};color:${navy};font-weight:700;font-size:17px;text-decoration:none;padding:15px 32px;border-radius:999px;">Confirm my vote</a>
    <p style="margin:22px 0 0 0;">We ask everyone to confirm so every vote on SPOTY is a real person. One vote per person, per salesperson, per year.</p>
  </td></tr>
  <tr><td style="padding:18px 36px 30px 36px;font-family:${SANS};font-size:13px;line-height:19px;color:#6B7280;">
    Button not working? Copy this link into your browser:<br><a href="${confirmUrl}" style="color:#6B7280;word-break:break-all;">${confirmUrl}</a>
  </td></tr>
  <tr><td style="background:#F8F9FB;border-top:1px solid ${line};padding:22px 36px;font-family:${SANS};font-size:12px;line-height:18px;color:#6B7280;">
    <b>Didn't vote?</b> Someone may have typed your address by mistake. Just ignore this email: no vote is counted and we won't email you again.<br>
    Questions? Email <a href="mailto:sales@spoty.club" style="color:#6B7280;">sales@spoty.club</a> · <a href="${SITE}/privacy" style="color:#6B7280;">Privacy</a>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `Confirm your vote for ${candidate}

${voterName ? 'Hi ' + voterName + ', one click' : 'One click'} and your vote counts towards Sales Person of the Year 2027. Voting is free:
${confirmUrl}

Didn't vote? Ignore this email: no vote is counted and we won't email you again.
`;
  return { from: FROM, to: [email], reply_to: REPLY_TO, subject, html, text };
}

// ---------- Notification (to you) ----------
function notifyEmail(email, firstName) {
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', dateStyle: 'medium', timeStyle: 'short' });
  return {
    from: NOTIFY_FROM,
    to: [process.env.NOTIFY_EMAIL || 'sales@spoty.club'],
    reply_to: email,
    subject: `New confirmed SPOTY sign-up: ${firstName ? firstName + ', ' : ''}${email}`,
    text: `New confirmed waitlist sign-up\n\n${firstName ? firstName + '\n' : ''}${email}\n${when} (UK time)\n\nSee everyone in Resend: Contacts, then the Waitlist segment.\n`,
    html: `<div style="font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;line-height:22px;color:#1B1F24;"><p style="margin:0 0 6px 0;color:#6B4E00;font-weight:700;">New confirmed sign-up</p><p style="margin:0;font-size:18px;"><b>${firstName ? esc(firstName) + ', ' : ''}${esc(email)}</b></p><p style="margin:4px 0 0 0;color:#4A5563;">${esc(when)} (UK time)</p></div>`
  };
}

async function sendEmail(key, message) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(message)
  });
  if (!r.ok) throw new Error(`Resend send failed ${r.status}: ${await r.text()}`);
  return r.json();
}

export { welcomeEmail, alreadyEmail, confirmEmail, voteConfirmEmail, inviterEmail, foundingInviteEmail, notifyEmail, sendEmail, unsubUrl, validToken, esc, SITE };
