// Partnership concept image for pitching a brand partner (private, "concept for discussion").
// Usage: node partner-mock.js "We Have A Meeting" [path/to/partner-logo.png]
// Writes docs/pitch/partner-mock-<slug>.png (kept off the public website).
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..', '..');
const FONTS = ['bodoni800.ttf', 'sora600.ttf'].map((f) => path.join(__dirname, 'fonts', f));
const MARK = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'spoty-mark.svg'), 'utf8');
const SERIF = "'Bodoni Moda 48pt', 'Bodoni Moda', serif";
const NAVY = '#0F2742', GOLD = '#C9971C', GL = '#F4D58A', ON = '#DCE4EF';
const [partner = 'Partner', logoFile] = process.argv.slice(2);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

let uid = 0;
const mark = (cx, top, h, op = 1) => {
  const n = ++uid, s = h / 240;
  const inner = MARK.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '')
    .replace(/id="(k\d+[a-z])"/g, `id="m${n}$1"`).replace(/url\(#(k\d+[a-z])\)/g, `url(#m${n}$1)`);
  return `<g transform="translate(${cx - 100 * s} ${top}) scale(${s})" opacity="${op}">${inner}</g>`;
};
const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${o.font || 'Sora'}" font-size="${o.size || 28}" font-weight="${o.w || 600}" fill="${o.fill || '#fff'}" text-anchor="${o.a || 'start'}"${o.sp ? ` letter-spacing="${o.sp}"` : ''}>${esc(s)}</text>`;

// Partner logo: their real file if given, otherwise a clearly marked placeholder with their name.
function logo(x, y, w, h, dark) {
  if (logoFile) {
    const mime = /\.svg$/i.test(logoFile) ? 'image/svg+xml' : /\.jpe?g$/i.test(logoFile) ? 'image/jpeg' : 'image/png';
    // Logos are usually made for white backgrounds, so they sit on a white tile.
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#FFFFFF"/>
<image href="data:${mime};base64,${fs.readFileSync(logoFile).toString('base64')}" x="${x + 10}" y="${y + 6}" width="${w - 20}" height="${h - 12}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="${dark ? '#B9C3D0' : 'rgba(255,255,255,0.55)'}" stroke-width="2" stroke-dasharray="8 7"/>
${t(x + w / 2, y + h / 2 + 4, partner, { size: Math.min(34, (w * 1.6) / partner.length), fill: dark ? NAVY : '#fff', a: 'middle' })}
${t(x + w / 2, y + h - 12, 'their logo here', { size: 14, fill: dark ? '#6B7280' : MUTED_LIGHT, a: 'middle' })}`;
}
const MUTED_LIGHT = '#9FB0C8';

const W = 1600, H = 1000;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="bg" cx="70%" cy="15%" r="90%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient>
<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.4"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect width="${W}" height="10" fill="${GOLD}"/>
${mark(1380, 520, 760, 0.05)}

<!-- top: the partnership lock-up -->
${mark(150, 70, 150)}
${t(240, 140, 'SPOTY', { font: SERIF, size: 64, w: 800, fill: GOLD, sp: 6 })}
${t(242, 178, 'SALES PERSON OF THE YEAR 2027', { size: 18, fill: GL, sp: 4 })}
${t(690, 150, '×', { size: 64, fill: GL, a: 'middle', w: 600 })}
${logo(770, 78, 330, 110, false)}
${t(1520, 110, 'CONCEPT FOR DISCUSSION', { size: 18, fill: MUTED_LIGHT, a: 'end', sp: 3 })}

<!-- left: headline -->
${t(100, 330, 'FOUNDING PARTNER · 2027 SEASON', { size: 24, fill: GL, sp: 5 })}
${t(100, 420, 'The world’s best salespeople,', { font: SERIF, size: 58, w: 800 })}
${t(100, 495, `in partnership with`, { font: SERIF, size: 58, w: 800 })}
${t(100, 570, `${partner}.`, { font: SERIF, size: 58, w: 800, fill: GL })}
${[['Your brand on every SPOTY leaderboard', 'world, country and age'], ['“The Wolf, presented by ' + partner + '”', 'at the live awards night, January 2028'], ['Featured in every member email', 'and the SPOTY launch campaign']].map(([a, b], i) => {
  const y = 670 + i * 92;
  return `<circle cx="118" cy="${y - 10}" r="14" fill="${GOLD}"/>${t(150, y, a, { size: 28 })}${t(150, y + 34, b, { size: 22, fill: ON })}`;
}).join('')}

<!-- right: leaderboard card with the partner strip -->
<g filter="url(#sh)">
<rect x="960" y="300" width="540" height="600" rx="28" fill="#FFFFFF"/>
</g>
<rect x="960" y="300" width="540" height="10" rx="5" fill="${GOLD}"/>
${t(995, 355, 'SPOTY 2027 · GLOBAL', { size: 18, fill: '#6B4E00', sp: 3 })}
${t(995, 398, 'Leaderboard', { size: 34, fill: NAVY })}
${[['Mike Reece', 248, '#E2A925'], ['Daniel Hughes', 231, '#C3CCD8'], ['Nina Becker', 197, '#C98451'], ['Arjun Mehta', 176, '#E2E5E9']].map(([n, v, c], i) => {
  const y = 460 + i * 78;
  return `<circle cx="1018" cy="${y}" r="20" fill="${c}"/>${t(1018, y + 8, i + 1, { size: 20, fill: NAVY, a: 'middle' })}
<circle cx="1080" cy="${y}" r="26" fill="#DCE4EF"/>${t(1080, y + 8, n.split(' ').map((p) => p[0]).join(''), { size: 18, fill: NAVY, a: 'middle' })}
${t(1122, y + 10, n, { size: 26, fill: '#1B1F24' })}${t(1465, y + 10, v, { size: 28, fill: NAVY, a: 'end' })}`;
}).join('')}
<rect x="960" y="790" width="540" height="110" rx="0" fill="#F3F4F6"/>
<rect x="960" y="880" width="540" height="20" fill="#FFFFFF"/>
<rect x="960" y="790" width="540" height="110" fill="#F3F4F6"/>
${t(995, 852, 'In partnership with', { size: 20, fill: '#6B7280' })}
${logo(1210, 808, 260, 74, true)}
</svg>`;

const slug = partner.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
fs.mkdirSync(path.join(ROOT, 'docs', 'pitch'), { recursive: true });
const out = path.join(ROOT, 'docs', 'pitch', `partner-mock-${slug}.png`);
fs.writeFileSync(out, new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Sora' } }).render().asPng());
console.log('wrote', out);
