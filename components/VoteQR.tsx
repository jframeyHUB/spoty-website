'use client';
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';

// A QR code for the member's vote link: shown on screen, and downloadable as a branded card
// (for a phone screen at an event, a desk, a business card or an email signature).
const NAVY = '#0F2742', GOLD = '#C9971C', GOLD_LIGHT = '#F4D58A';

function matrix(url: string) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  return { n, dark: (r: number, c: number) => qr.isDark(r, c) };
}

export default function VoteQR({ url, name }: { url: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const { n, dark } = useMemo(() => matrix(url), [url]);
  const path = useMemo(() => {
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return d;
  }, [n, dark]);
  const short = url.replace(/^https?:\/\/(www\.)?/, '');

  async function download() {
    setBusy(true);
    try {
      const W = 1080, H = 1350, S = 2; // portrait card, drawn at 2x for print
      const cv = document.createElement('canvas');
      cv.width = W * S; cv.height = H * S;
      const g = cv.getContext('2d')!;
      g.scale(S, S);
      g.fillStyle = NAVY; g.fillRect(0, 0, W, H);
      g.fillStyle = GOLD; g.fillRect(0, 0, W, 14);
      g.textAlign = 'center';
      g.fillStyle = GOLD_LIGHT; g.font = '700 34px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      g.fillText('SALES PERSON OF THE YEAR 2027', W / 2, 120);
      g.fillStyle = '#FFFFFF'; g.font = '800 76px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      const title = `Vote for ${name}`;
      let size = 76;
      while (g.measureText(title).width > W - 120 && size > 40) { size -= 4; g.font = `800 ${size}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; }
      g.fillText(title, W / 2, 220);
      // QR on a white rounded panel
      const P = 720, X = (W - P) / 2, Y = 300, R = 36;
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.roundRect(X, Y, P, P, R); g.fill();
      const quiet = 40, cell = (P - quiet * 2) / n;
      g.fillStyle = NAVY;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) g.fillRect(X + quiet + c * cell, Y + quiet + r * cell, Math.ceil(cell), Math.ceil(cell));
      g.fillStyle = GOLD_LIGHT; g.font = '800 54px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      g.fillText('Scan to vote. It\u2019s free.', W / 2, 1130);
      g.fillStyle = '#DCE4EF'; g.font = '600 36px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      g.fillText(short, W / 2, 1200);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = '500 28px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      g.fillText('One vote per person, per salesperson, per year', W / 2, 1270);
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = `SPOTY vote QR - ${name}.png`;
      a.click();
    } finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ gap: 10, alignItems: 'center' }}>
      <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={180} height={180} role="img" aria-label={`QR code for ${short}`} style={{ background: '#fff', borderRadius: 12, border: '1px solid #E2E5E9' }} shapeRendering="crispEdges">
        <path d={path} fill={NAVY} />
      </svg>
      <p className="soft small" style={{ textAlign: 'center' }}>Show this on your phone or print it. Anyone who scans it can vote for you, free.</p>
      <button type="button" className="btn btn-line btn-sm" onClick={download} disabled={busy}>{busy ? 'Making…' : 'Download QR card'}</button>
    </div>
  );
}
