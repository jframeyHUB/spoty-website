// LinkedIn carousel for the SPOTY page: 4 slides, 1080 x 1350, exported as PNGs and one multi-page PDF.
// Run: node carousel.js   (writes to public/brand/social/carousel/)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..', '..');
const FONTS = ['bodoni800.ttf', 'bodoni700.ttf', 'sora600.ttf'].map((f) => path.join(__dirname, 'fonts', f));
const MARK = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'spoty-mark.svg'), 'utf8');
const SERIF = "'Bodoni Moda 48pt', 'Bodoni Moda', serif";
const NAVY = '#0F2742', GOLD = '#C9971C', GL = '#F4D58A', ON = '#DCE4EF', MUTED = '#9FB0C8';
const W = 1080, H = 1350;

let uid = 0;
function mark(cx, top, h, op = 1) {
  const n = ++uid, s = h / 240;
  const inner = MARK.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '')
    .replace(/id="(k\d+[a-z])"/g, `id="m${n}$1"`).replace(/url\(#(k\d+[a-z])\)/g, `url(#m${n}$1)`);
  return `<g transform="translate(${cx - 100 * s} ${top}) scale(${s})" opacity="${op}">${inner}</g>`;
}
const t = (x, y, str, { font = 'Sora', size = 40, weight = 600, fill = '#FFFFFF', anchor = 'start', spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${spacing}"` : ''}>${String(str).replace(/&/g, '&amp;')}</text>`;
const bold = (inner, c, w = 2.5) => `<g stroke="${c}" stroke-width="${w}" stroke-linejoin="round">${inner}</g>`;

function frame(n, body, total = 4) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="bg${n}" cx="70%" cy="20%" r="90%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg${n})"/>
<rect width="${W}" height="12" fill="${GOLD}"/>
${mark(930, 900, 620, 0.05)}
${t(80, 110, 'SPOTY', { font: SERIF, size: 44, weight: 800, fill: GOLD, spacing: 6 })}
${t(W - 80, 110, `${n} / ${total}`, { size: 30, fill: MUTED, anchor: 'end' })}
${body}
${n < total ? `${t(W - 132, H - 70, 'Swipe', { size: 32, fill: GL, anchor: 'end' })}<path d="M${W - 120} ${H - 81} h34 m-13 -13 l13 13 l-13 13" fill="none" stroke="${GL}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
</svg>`;
}

const BODY = [
  // 1. Hook
  `
${mark(540, 230, 420)}
${bold(t(540, 820, 'Sales has no Oscars.', { font: SERIF, size: 92, weight: 800, anchor: 'middle' }), '#FFFFFF')}
${bold(t(540, 940, 'Until now.', { font: SERIF, size: 92, weight: 800, fill: GL, anchor: 'middle' }), GL)}
${t(540, 1050, 'Introducing SPOTY: Sales Person of the Year', { size: 36, fill: ON, anchor: 'middle' })}`,

  // 2. What it is
  `
${t(80, 260, 'WHAT IS SPOTY?', { size: 32, fill: GL, spacing: 6 })}
${bold(t(80, 370, 'The global awards', { font: SERIF, size: 80, weight: 800 }), '#FFFFFF')}
${bold(t(80, 470, 'for salespeople.', { font: SERIF, size: 80, weight: 800 }), '#FFFFFF')}
${[['🗳', 'Voted for by the people', "who've seen you sell"], ['🌍', 'Live leaderboards for the world,', 'every country and every age'], ['🏆', 'Winners crowned at a live', 'awards night, January 2028'], ['✓', 'Free to join', 'for every salesperson']].map(([ic, a, b], i) => {
  const y = 620 + i * 150;
  return `<circle cx="125" cy="${y - 12}" r="42" fill="${GOLD}"/>${ic === '✓' ? `<path d="M${105} ${y - 12} l14 14 l26 -28" fill="none" stroke="${NAVY}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : t(125, y + 4, String(i + 1), { size: 40, fill: NAVY, anchor: 'middle', weight: 600 })}
${t(200, y - 18, a, { size: 38 })}${t(200, y + 32, b, { size: 32, fill: ON })}`;
}).join('')}`,

  // 3. The awards
  `
${t(80, 260, 'WHAT YOU COULD WIN', { size: 32, fill: GL, spacing: 6 })}
${[['The Wolf', 'Most votes in the world', 'Trophy'], ['Youngest & Oldest', 'in the World', 'Trophy'], ['President', 'Most votes in your country', 'Digital certificate'], ['Prime Closer', 'Most votes for your age', 'Digital certificate'], ['Mover of the Month', 'Most votes that month', 'Feature']].map(([a, b, prize], i) => {
  const y = 360 + i * 175;
  return `<rect x="80" y="${y}" width="920" height="150" rx="22" fill="rgba(255,255,255,0.05)" stroke="${i < 2 ? GOLD : 'rgba(244,213,138,0.35)'}" stroke-width="${i < 2 ? 3 : 2}"/>
${t(120, y + 68, a, { font: SERIF, size: 50, weight: 800, fill: i < 2 ? GL : '#FFFFFF' })}
${t(120, y + 118, b, { size: 30, fill: ON })}
${t(960, y + 92, prize, { size: 28, fill: GL, anchor: 'end' })}`;
}).join('')}`,

  // 4. CTA
  `
${t(540, 260, 'THE FIRST 1,000 ONLY', { size: 34, fill: GL, anchor: 'middle', spacing: 6 })}
${bold(t(540, 380, 'Become a', { font: SERIF, size: 90, weight: 800, anchor: 'middle' }), '#FFFFFF')}
${bold(t(540, 490, 'Founding Member.', { font: SERIF, size: 90, weight: 800, fill: GL, anchor: 'middle' }), GL)}
${mark(540, 560, 300)}
${t(540, 960, 'Invite 3 salespeople.', { size: 44, anchor: 'middle' })}
${t(540, 1020, 'Get a gold badge on your profile, for life.', { size: 34, fill: ON, anchor: 'middle' })}
<rect x="250" y="1090" width="580" height="110" rx="55" fill="${GOLD}"/>
${t(540, 1163, 'spoty.club/founding', { size: 44, fill: NAVY, anchor: 'middle' })}`
];

const LINKEDIN = BODY.map((b, i) => frame(i + 1, b, 4));

// Instagram: links aren't clickable in captions, so the last slide points to the bio; plus a visual leaderboard slide.
const boardUri = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'public', 'brand', 'social', 'leaderboard-card.png')).toString('base64');
const igBoard = `
${t(540, 250, 'SEE WHERE YOU RANK', { size: 32, fill: GL, anchor: 'middle', spacing: 6 })}
${bold(t(540, 350, 'The world. Your country.', { font: SERIF, size: 70, weight: 800, anchor: 'middle' }), '#FFFFFF')}
${bold(t(540, 440, 'Your age.', { font: SERIF, size: 70, weight: 800, fill: GL, anchor: 'middle' }), GL)}
<image href="${boardUri}" x="210" y="500" width="660" height="590"/>
${t(540, 1170, 'Live leaderboards, voted by your clients and colleagues.', { size: 30, fill: ON, anchor: 'middle' })}`;
const igCta = BODY[3].replace('>spoty.club/founding</text>', '>Link in bio</text>')
  + `${t(540, 1260, 'spoty.club/founding', { size: 32, fill: ON, anchor: 'middle' })}`;
const INSTAGRAM = [BODY[0], BODY[1], igBoard, BODY[2], igCta].map((b, i) => frame(i + 1, b, 5));

// Minimal multi-page PDF, one full-page image per slide (no extra dependencies).
function pdf(images) {
  const objs = [], pages = [];
  const add = (b) => { objs.push(b); return objs.length; };
  const catalog = add(null), pagesId = add(null);
  for (const img of images) {
    const { width, height, pixels } = img;
    const rgb = Buffer.alloc(width * height * 3);
    for (let i = 0, j = 0; i < pixels.length; i += 4, j += 3) { rgb[j] = pixels[i]; rgb[j + 1] = pixels[i + 1]; rgb[j + 2] = pixels[i + 2]; }
    const data = zlib.deflateSync(rgb, { level: 9 });
    const imgId = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>\nstream\n`), data, Buffer.from('\nendstream')]));
    const content = Buffer.from(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
    const cId = add(Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`), content, Buffer.from('\nendstream')]));
    pages.push(add(Buffer.from(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cId} 0 R >>`)));
  }
  objs[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objs[pagesId - 1] = Buffer.from(`<< /Type /Pages /Kids [${pages.map((p) => `${p} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  const parts = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')], offsets = [];
  let pos = parts[0].length;
  objs.forEach((o, i) => { const chunk = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), o, Buffer.from('\nendobj\n')]); offsets.push(pos); parts.push(chunk); pos += chunk.length; });
  parts.push(Buffer.from(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${pos}\n%%EOF\n`));
  return Buffer.concat(parts);
}

function render(set, dir, pdfName) {
  const out = path.join(ROOT, 'public', 'brand', 'social', dir);
  fs.mkdirSync(out, { recursive: true });
  const images = set.map((svg, i) => {
    const img = new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Sora' } }).render();
    fs.writeFileSync(path.join(out, `slide-${i + 1}.png`), img.asPng());
    return img;
  });
  if (pdfName) fs.writeFileSync(path.join(out, pdfName), pdf(images));
  console.log('wrote', images.length, 'slides to', dir);
}
render(LINKEDIN, 'carousel', 'SPOTY-carousel.pdf');
render(INSTAGRAM, 'carousel-instagram');
