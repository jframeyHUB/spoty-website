// Social media profile pictures (Instagram, TikTok, etc.): 1080 x 1080, safe inside the circular crop.
// Run: node social.js   (writes to public/brand/social/)
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..', '..');
const FONTS = ['bodoni800.ttf', 'sora600.ttf'].map((f) => path.join(__dirname, 'fonts', f));
const MARK = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'spoty-mark.svg'), 'utf8');
const NAVY = '#0F2742', GOLD = '#C9971C';
const SERIF = "'Bodoni Moda 48pt', 'Bodoni Moda', Didot, serif";

let uid = 0;
function mark(cx, top, h, colour) {
  const n = ++uid;
  let inner = MARK.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
  inner = inner.replace(/id="(k\d+[a-z])"/g, `id="m${n}$1"`).replace(/url\(#(k\d+[a-z])\)/g, `url(#m${n}$1)`).split('#C9971C').join(colour);
  const s = h / 240;
  return `<g transform="translate(${cx - 100 * s} ${top}) scale(${s})">${inner}</g>`;
}

const glow = `<defs><radialGradient id="g" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#1C4370"/><stop offset="1" stop-color="${NAVY}"/></radialGradient></defs>`;

const VARIANTS = {
  // Rosette only: reads best at Instagram's tiny avatar size.
  'instagram-profile': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080">${glow}<rect width="1080" height="1080" fill="url(#g)"/>${mark(540, 180, 720, GOLD)}</svg>`,
  // Rosette + SPOTY wordmark, for places the picture shows larger.
  'instagram-profile-wordmark': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080">${glow}<rect width="1080" height="1080" fill="url(#g)"/>${mark(540, 160, 560, GOLD)}<text x="540" y="850" text-anchor="middle" font-family="${SERIF}" font-weight="800" font-size="132" letter-spacing="10" fill="${GOLD}">SPOTY</text></svg>`
};

const out = path.join(ROOT, 'public', 'brand', 'social');
fs.mkdirSync(out, { recursive: true });
for (const [name, svg] of Object.entries(VARIANTS)) {
  fs.writeFileSync(path.join(out, `${name}.png`), new Resvg(svg, { fitTo: { mode: 'width', value: 1080 }, font: { fontFiles: FONTS, loadSystemFonts: false } }).render().asPng());
  // Preview of how it looks once Instagram crops it to a circle.
  const preview = svg.replace('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080">', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080"><clipPath id="c"><circle cx="540" cy="540" r="540"/></clipPath><rect width="1080" height="1080" fill="#ffffff"/><g clip-path="url(#c)">').replace(/<\/svg>$/, '</g></svg>');
  fs.writeFileSync(path.join(out, `${name}-circle-preview.png`), new Resvg(preview, { fitTo: { mode: 'width', value: 540 }, font: { fontFiles: FONTS, loadSystemFonts: false } }).render().asPng());
  if (name === 'instagram-profile') fs.writeFileSync(path.join(out, 'spoty-logo-300.png'), new Resvg(svg, { fitTo: { mode: 'width', value: 300 }, font: { fontFiles: FONTS, loadSystemFonts: false } }).render().asPng());
  console.log('wrote', name);
}
