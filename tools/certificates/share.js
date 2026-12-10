// SPOTY share images: the website link preview (og.png) and the generic
// "I'm going for SPOTY 2027" LinkedIn banner and square post sent in the welcome email.
// Run: node share.js   (writes to assets/og.png and assets/share/)

const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..', '..');
const FONTS = ['bodoni800.ttf', 'bodoni700.ttf', 'bodoni600italic.ttf', 'sora600.ttf'].map((f) => path.join(__dirname, 'fonts', f));
const MARK = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'spoty-mark.svg'), 'utf8');
const SERIF = "'Bodoni Moda 48pt', 'Bodoni Moda', Didot, serif";
const NAVY = '#0F2742', GOLD = '#C9971C', GOLD_LIGHT = '#F4D58A', MUTED = '#8FA0B8', ON_NAVY = '#DCE4EF';
const opts = { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Sora' } };

let uid = 0;
function mark(x, y, h, colour = GOLD, opacity = 1) {
  const n = ++uid;
  let inner = MARK.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
  inner = inner.replace(/id="(k\d+[a-z])"/g, `id="m${n}$1"`).replace(/url\(#(k\d+[a-z])\)/g, `url(#m${n}$1)`);
  inner = inner.split('#C9971C').join(colour);
  const s = h / 240;
  return `<g transform="translate(${x - 100 * s} ${y}) scale(${s})" opacity="${opacity}">${inner}</g>`;
}

// Measure a string's rendered width so the strike-through and "vote." land exactly.
function width(str, font, size, weight) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="400"><text x="0" y="300" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="#000" xml:space="preserve">${str}</text></svg>`;
  const box = new Resvg(svg, opts).getBBox();
  return box ? box.x + box.width : 0;
}

// "Sell me this ~~pen~~ vote." starting at x (left aligned) or centred on cx.
function headline({ x, cx, y, size }) {
  const font = 'Sora', weight = 600;
  const space = width('a a', font, size, weight) - width('aa', font, size, weight) + size * 0.08;
  const w1 = width('Sell me this', font, size, weight);
  const wPen = width('pen', font, size, weight);
  const wVote = width('vote.', font, size, weight);
  const total = w1 + space + wPen + space + wVote;
  const left = cx !== undefined ? cx - total / 2 : x;
  const xPen = left + w1 + space, xVote = xPen + wPen + space;
  const t = (tx, str, fill) => `<text x="${tx}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}">${str}</text>`;
  const sy = y - size * 0.3;
  return t(left, 'Sell me this', '#FFFFFF') + t(xPen, 'pen', MUTED) + t(xVote, 'vote.', GOLD_LIGHT) +
    `<rect x="${xPen - size * 0.06}" y="${sy - size * 0.045}" width="${wPen + size * 0.12}" height="${size * 0.09}" rx="${size * 0.03}" fill="${GOLD}" transform="rotate(-5 ${xPen + wPen / 2} ${sy})"/>`;
}

const text = (x, y, str, { font = 'Sora', size = 30, weight = 600, fill = '#FFFFFF', anchor = 'start', spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${spacing}"` : ''}>${str}</text>`;
const bold = (inner, colour, w = 2) => `<g stroke="${colour}" stroke-width="${w}" stroke-linejoin="round">${inner}</g>`;

// ---------- Link preview, 1200 x 630 ----------
// Link preview, 1200 x 630. Everything important sits in the centre 630 x 630 square,
// because WhatsApp/iMessage often crop previews to a square on phones.
function ogBase(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<defs><radialGradient id="ogbg" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>
<rect width="1200" height="630" fill="url(#ogbg)"/>
${mark(60, 120, 560, GOLD, 0.07)}
${mark(1140, 120, 560, GOLD, 0.07)}
<rect width="1200" height="10" fill="${GOLD}"/>
${body}
</svg>`;
}
function centred2(y1, y2, size) {
  // "Sell me this" / "~~pen~~ vote." on two centred lines
  const f = 'Sora', w = 600;
  const l1 = width('Sell me this', f, size, w);
  const sp = width('a a', f, size, w) - width('aa', f, size, w) + size * 0.08;
  const wp = width('pen', f, size, w), wv = width('vote.', f, size, w);
  const x2 = 600 - (wp + sp + wv) / 2, xv = x2 + wp + sp, sy = y2 - size * 0.3;
  const tt = (x, y, str, fill) => `<text x="${x}" y="${y}" font-family="${f}" font-size="${size}" font-weight="${w}" fill="${fill}">${str}</text>`;
  return tt(600 - l1 / 2, y1, 'Sell me this', '#FFFFFF') + tt(x2, y2, 'pen', MUTED) + tt(xv, y2, 'vote.', GOLD_LIGHT)
    + `<rect x="${x2 - size * 0.06}" y="${sy - size * 0.045}" width="${wp + size * 0.12}" height="${size * 0.09}" rx="${size * 0.03}" fill="${GOLD}" transform="rotate(-5 ${x2 + wp / 2} ${sy})"/>`;
}
const pill = (y, label, w = 300) => `<rect x="${600 - w / 2}" y="${y}" width="${w}" height="66" rx="33" fill="${GOLD}"/>${text(600, y + 45, label, { size: 32, fill: NAVY, anchor: 'middle' })}`;
function og() {
  return ogBase(`${mark(600, 34, 210)}
${centred2(338, 425, 78)}
${pill(470, 'spoty.club', 280)}
${text(600, 590, 'SALES PERSON OF THE YEAR 2027', { size: 20, fill: GOLD_LIGHT, anchor: 'middle', spacing: 5 })}`);
}
function ogFounding() {
  return ogBase(`${mark(600, 34, 210)}
${text(600, 300, 'BECOME A', { size: 26, fill: GOLD_LIGHT, anchor: 'middle', spacing: 8 })}
${bold(text(600, 382, 'Founding Member', { font: SERIF, size: 62, weight: 800, anchor: 'middle' }), '#FFFFFF', 2)}
${text(600, 436, 'First 1,000 only · Gold badge for life', { size: 26, fill: ON_NAVY, anchor: 'middle' })}
${pill(480, 'spoty.club/founding', 380)}`);
}

// ---------- Generic LinkedIn banner, 1584 x 396 (left 500px kept clear for the profile photo) ----------
function banner() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1584 396" width="1584" height="396">
<rect width="1584" height="396" fill="${NAVY}"/>
<rect width="1584" height="8" fill="${GOLD}"/>
${mark(1380, -120, 700, GOLD, 0.06)}
${mark(1420, 48, 300)}
${text(520, 148, 'SALES PERSON OF THE YEAR 2027', { size: 28, fill: GOLD_LIGHT, spacing: 6 })}
${bold(text(518, 240, "I'm going for SPOTY 2027", { font: SERIF, size: 54, weight: 800 }), '#FFFFFF', 2.4)}
${text(520, 306, 'Early access · spoty.club', { size: 32 })}
</svg>`;
}

// ---------- Square post, 1080 x 1080 ----------
function post() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
<rect width="1080" height="1080" fill="${NAVY}"/>
${mark(860, 420, 900, GOLD, 0.06)}
<rect x="36" y="36" width="1008" height="1008" fill="none" stroke="${GOLD}" stroke-width="6"/>
${mark(540, 110, 300)}
${text(540, 500, "I'M GOING FOR", { size: 30, fill: GOLD_LIGHT, anchor: 'middle', spacing: 8 })}
${bold(text(540, 590, 'Sales Person', { font: SERIF, size: 92, weight: 800, anchor: 'middle' }), '#FFFFFF', 2.4)}
${bold(text(540, 690, 'of the Year 2027', { font: SERIF, size: 92, weight: 800, anchor: 'middle' }), '#FFFFFF', 2.4)}
${headline({ cx: 540, y: 820, size: 64 })}
${text(540, 960, 'Early access · spoty.club', { size: 32, fill: ON_NAVY, anchor: 'middle' })}
</svg>`;
}

// ---------- Founder's personal LinkedIn banner, 1584 x 396 (bottom-left kept clear for the profile photo) ----------
function founderBanner() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1584 396" width="1584" height="396">
<defs><radialGradient id="fg" cx="70%" cy="30%" r="80%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>
<rect width="1584" height="396" fill="url(#fg)"/>
<rect width="1584" height="8" fill="${GOLD}"/>
${mark(1400, -150, 760, GOLD, 0.06)}
${mark(1430, 50, 296)}
${text(560, 110, 'FOUNDER · SPOTY', { size: 24, fill: GOLD_LIGHT, spacing: 6 })}
${headline({ x: 556, y: 196, size: 64 })}
${text(560, 252, 'The global awards for salespeople · 2027', { size: 26, fill: ON_NAVY })}
<rect x="560" y="288" width="352" height="56" rx="28" fill="${GOLD}"/>
${text(736, 325, 'Early access · spoty.club', { size: 24, fill: NAVY, anchor: 'middle' })}
</svg>`;
}

// ---------- LinkedIn article cover, 1920 x 1080 ----------
function articleCover() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
<defs><radialGradient id="ag" cx="72%" cy="40%" r="75%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>
<rect width="1920" height="1080" fill="url(#ag)"/>
<rect width="1920" height="12" fill="${GOLD}"/>
${mark(1450, 60, 1150, GOLD, 0.06)}
${mark(1560, 270, 500)}
${text(150, 300, 'SALES PERSON OF THE YEAR 2027', { size: 36, fill: GOLD_LIGHT, spacing: 8 })}
${bold(text(146, 450, 'Sales has no Oscars.', { font: SERIF, size: 100, weight: 800 }), '#FFFFFF', 3)}
${bold(text(146, 590, "So I'm building one.", { font: SERIF, size: 100, weight: 800, fill: GOLD_LIGHT }), GOLD_LIGHT, 3)}
${headline({ x: 150, y: 760, size: 64 })}
${text(150, 900, 'spoty.club', { size: 40, fill: ON_NAVY })}
</svg>`;
}

const png = (svg, w) => new Resvg(svg, { ...opts, fitTo: { mode: 'width', value: w } }).render().asPng();
fs.mkdirSync(path.join(ROOT, 'public', 'assets', 'share'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'assets', 'og.png'), png(og(), 1200));
fs.writeFileSync(path.join(ROOT, 'public', 'assets', 'og-founding.png'), png(ogFounding(), 1200));
fs.writeFileSync(path.join(ROOT, 'public', 'assets', 'share', 'spoty-linkedin-banner.png'), png(banner(), 1584));
fs.writeFileSync(path.join(ROOT, 'public', 'assets', 'share', 'spoty-post.png'), png(post(), 1080));
fs.mkdirSync(path.join(ROOT, 'public', 'brand', 'social'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'brand', 'social', 'linkedin-article-cover.png'), png(articleCover(), 1920));
fs.writeFileSync(path.join(ROOT, 'public', 'brand', 'social', 'linkedin-banner-founder.png'), png(founderBanner(), 1584));
console.log('wrote assets/og.png, assets/share/spoty-linkedin-banner.png, assets/share/spoty-post.png');
