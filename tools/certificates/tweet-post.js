// Instagram post (1080 x 1350) styled like a tweet, on the SPOTY navy background.
// Usage: node tweet-post.js  -> content/images/instagram/tweet-gtm-week-one.png
const fs = require('fs'), path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const ROOT = path.join(__dirname, '..', '..');
const MARK = fs.readFileSync(path.join(ROOT, 'public/assets/spoty-mark.svg'), 'utf8');
const NAVY = '#0F2742', GOLD = '#C9971C', GL = '#F4D58A';
let uid = 0;
const mark = (cx, top, h, opacity = 1) => { const n = ++uid, s = h / 240; const inner = MARK.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '').replace(/id="(k\d+[a-z])"/g, `id="t${n}$1"`).replace(/url\(#(k\d+[a-z])\)/g, `url(#t${n}$1)`); return `<g opacity="${opacity}" transform="translate(${cx - 100 * s} ${top}) scale(${s})">${inner}</g>`; };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const BODY = "'Segoe UI', sans-serif";
const FONTS = [path.join(__dirname, 'fonts/sora600.ttf'), 'C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/segoeuib.ttf'];

const lines = [
  ['Is our GTM strategy broken?', 'b'],
  [''],
  ['7 days in. No ads. No budget.'],
  [''],
  ['20+ sign-ups.', 'g'],
  ['People joining while we sleep.'],
  ['(Shout out to our internationals', 'globe'],
];
const X = 150, LH = 66;
let y = 530;
// width of a line of body text, measured by rendering it
const measure = (str, size) => { const r = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="200"><text x="0" y="100" font-family="${BODY}" font-size="${size}">${esc(str)}</text></svg>`, { font: { fontFiles: FONTS, loadSystemFonts: false } }); const b = r.getBBox(); return b ? b.x + b.width : 0; };
const globe = (x, y) => `<g transform="translate(${x} ${y - 38})"><circle cx="21" cy="21" r="20" fill="#2F7DE1"/><path d="M9 9c5 0 7 3 6 6s-5 3-4 7 4 3 3 7-4 5-6 4a20 20 0 0 1 1-24zM24 4c3 2 9 3 11 8s-2 6-5 6-3 3-1 6 3 7 0 10-6 1-5-4-4-5-3-9 3-7 0-9 1-3 3-4z" fill="#3DBB5E"/><circle cx="21" cy="21" r="20" fill="none" stroke="#1C5FB8" stroke-width="1.5"/></g>`;
const body = lines.map(([s, k]) => {
  if (k === 'globe') { const w = measure(s, 46); const out = `<text x="${X}" y="${y}" font-family="${BODY}" font-size="46" fill="#0F1419">${esc(s)}</text>${globe(X + w + 12, y)}<text x="${X + w + 62}" y="${y}" font-family="${BODY}" font-size="46" fill="#0F1419">)</text>`; y += LH; return out; }
  const out = s ? `<text x="${X}" y="${y}" font-family="${BODY}" font-size="${k === 'b' ? 52 : 46}" font-weight="${k ? 700 : 400}" fill="${k === 'g' ? '#B07D10' : '#0F1419'}">${esc(s)}</text>` : '';
  y += s ? LH : 26; return out;
}).join('\n');
const cardTop = 250, cardBottom = y + 190;
const icon = (x, d) => `<g transform="translate(${x} ${cardBottom - 82}) scale(1.9)" fill="none" stroke="#536471" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<defs>
  <radialGradient id="bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient>
  <filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#000" flood-opacity="0.45"/></filter>
  <clipPath id="av"><circle cx="${X + 46}" cy="${cardTop + 116}" r="46"/></clipPath>
</defs>
<rect width="1080" height="1350" fill="url(#bg)"/>
${mark(-40, -60, 620, 0.06)}
${mark(1120, 900, 620, 0.06)}
<rect width="1080" height="12" fill="${GOLD}"/>
<text x="540" y="150" font-family="Sora" font-size="26" font-weight="600" fill="${GL}" text-anchor="middle" letter-spacing="8">WEEK ONE · BUILDING IN PUBLIC</text>

<rect x="90" y="${cardTop}" width="900" height="${cardBottom - cardTop}" rx="40" fill="#FFFFFF" filter="url(#sh)"/>
<circle cx="${X + 46}" cy="${cardTop + 116}" r="49" fill="${GOLD}"/>
<circle cx="${X + 46}" cy="${cardTop + 116}" r="46" fill="${NAVY}"/>
<g clip-path="url(#av)">${mark(X + 46, cardTop + 78, 80)}</g>
<text x="${X + 116}" y="${cardTop + 106}" font-family="${BODY}" font-size="40" font-weight="700" fill="#0F1419">SPOTY</text>
<g transform="translate(${X + 262} ${cardTop + 74})"><path d="M18 0l5 4 6-1 2 6 6 3-2 6 2 6-6 3-2 6-6-1-5 4-5-4-6 1-2-6-6-3 2-6-2-6 6-3 2-6 6 1z" fill="${GOLD}"/><path d="M11 18l5 5 9-10" fill="none" stroke="${NAVY}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>
<text x="${X + 116}" y="${cardTop + 150}" font-family="${BODY}" font-size="34" fill="#536471">@spoty.club</text>

${body}

<text x="${X}" y="${cardBottom - 150}" font-family="${BODY}" font-size="32" fill="#536471">9:41 AM · Dec 11, 2026</text>
<line x1="${X}" x2="${990 - 60}" y1="${cardBottom - 112}" y2="${cardBottom - 112}" stroke="#EFF3F4" stroke-width="2"/>
${icon(X + 10, '<path d="M3 10a7 6 0 1 1 3 5l-4 2 1-4"/>')}
${icon(X + 230, '<path d="M4 7h11l-3-3M16 13H5l3 3"/>')}
${icon(X + 450, '<path d="M10 17s-7-4.3-7-9a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 4.7-7 9-7 9z"/>')}
${icon(X + 670, '<path d="M10 3v10M6 7l4-4 4 4M4 12v4h12v-4"/>')}

<rect x="340" y="${cardBottom + 70}" width="400" height="84" rx="42" fill="${GOLD}"/>
<text x="540" y="${cardBottom + 124}" font-family="Sora" font-size="34" font-weight="600" fill="${NAVY}" text-anchor="middle">spoty.club</text>
</svg>`;
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1080 }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Segoe UI' } }).render().asPng();
const out = path.join(ROOT, 'content/images/instagram/tweet-gtm-week-one.png');
fs.writeFileSync(out, png); console.log('wrote', out, 'card bottom', cardBottom);
