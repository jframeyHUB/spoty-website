'use client';
import { useEffect, useMemo, useState } from 'react';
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
  const [big, setBig] = useState(false); // full-screen QR for someone to scan off your phone
  useEffect(() => {
    if (!big) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBig(false); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [big]);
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
      <button type="button" className="qr-tap" onClick={() => setBig(true)} aria-label="Show QR code full screen">
        <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={180} height={180} role="img" aria-label={`QR code for ${short}`} shapeRendering="crispEdges">
          <path d={path} fill={NAVY} />
        </svg>
        <span className="qr-tap-hint">Tap to enlarge</span>
      </button>
      <p className="soft small" style={{ textAlign: 'center' }}>Tap the code to fill your screen, then let people scan it. Anyone who scans it can vote for you, free.</p>
      <button type="button" className="btn btn-line btn-sm" onClick={download} disabled={busy}>{busy ? 'Making…' : 'Download QR card'}</button>
      {big ? (
        <div className="qr-full" role="dialog" aria-modal="true" aria-label={`Vote for ${name}: scan this QR code`} onClick={() => setBig(false)}>
          <button type="button" className="qr-full-x" aria-label="Close" onClick={() => setBig(false)}>×</button>
          <p className="qr-full-eyebrow">Sales Person of the Year 2027</p>
          <h2 className="qr-full-name">Vote for {name}</h2>
          <div className="qr-full-code">
            <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label={`QR code for ${short}`} shapeRendering="crispEdges">
              <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
              <path d={path} fill={NAVY} />
            </svg>
          </div>
          <p className="qr-full-cta">Scan to vote. It's free.</p>
          <p className="qr-full-url">{short}</p>
          <p className="qr-full-close">Tap anywhere to close</p>
        </div>
      ) : null}
    </div>
  );
}
