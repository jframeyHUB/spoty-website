'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// LinkedIn-style photo editor: drag to move, zoom, straighten and rotate, with a round crop preview.
const VIEW = 300;   // on-screen editing square (CSS px)
const OUT = 512;    // saved photo size

type Props = { src: File | string; onCancel: () => void; onSave: (blob: Blob) => void | Promise<void> };

export default function PhotoEditor({ src, onCancel, onSave }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);          // 1 = just fills the circle
  const [turn, setTurn] = useState(0);          // quarter turns
  const [straighten, setStraighten] = useState(0); // degrees, -45..45
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src);
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => setImg(i);
    i.onerror = () => setError("We couldn't open that photo. Please try another.");
    i.src = url;
    return () => { if (typeof src !== 'string') URL.revokeObjectURL(url); };
  }, [src]);

  const angle = ((turn * 90 + straighten) * Math.PI) / 180;
  const fit = useCallback((size: number) => {
    if (!img) return 1;
    const t = (Math.abs(straighten) * Math.PI) / 180;
    // Minimum scale so the (possibly straightened) photo always covers the whole square.
    return Math.max(size / img.naturalWidth, size / img.naturalHeight) * (Math.cos(t) + Math.sin(t));
  }, [img, straighten]);

  const clampOff = useCallback((o: { x: number; y: number }, z = zoom) => {
    const max = (VIEW * (z - 1)) / 2;
    return { x: Math.max(-max, Math.min(max, o.x)), y: Math.max(-max, Math.min(max, o.y)) };
  }, [zoom]);

  const draw = useCallback((ctx: CanvasRenderingContext2D, size: number) => {
    if (!img) return;
    const k = size / VIEW;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2 + off.x * k, size / 2 + off.y * k);
    ctx.rotate(angle);
    const s = fit(size) * zoom;
    ctx.scale(s, s);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  }, [img, off, angle, fit, zoom]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !img) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = VIEW * dpr; c.height = VIEW * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    draw(ctx, VIEW * dpr);
  }, [draw, img]);

  // Keep the photo covering the circle when zoom changes.
  useEffect(() => { setOff((o) => clampOff(o)); }, [zoom, clampOff]);

  function down(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
  }
  function move(e: React.PointerEvent) {
    if (!drag.current) return;
    setOff(clampOff({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }));
  }
  function wheel(e: React.WheelEvent) {
    setZoom((z) => Math.max(1, Math.min(4, z - e.deltaY * 0.0015)));
  }

  async function save() {
    if (!img) return;
    setBusy(true);
    const c = document.createElement('canvas');
    c.width = c.height = OUT;
    draw(c.getContext('2d')!, OUT);
    c.toBlob(async (b) => {
      if (!b) { setBusy(false); return setError("We couldn't save that photo. Please try again."); }
      try { await onSave(b); } finally { setBusy(false); }
    }, 'image/jpeg', 0.9);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Edit photo" className="pe-backdrop">
      <div className="pe-card">
        <div className="pe-head"><h2>Edit photo</h2><button className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="Close">✕</button></div>
        <div className="pe-stage">
          <div className="pe-frame" style={{ width: VIEW, height: VIEW }}>
            <canvas ref={canvasRef} style={{ width: VIEW, height: VIEW, touchAction: 'none', cursor: drag.current ? 'grabbing' : 'grab' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} onWheel={wheel} />
            <div className="pe-mask" aria-hidden="true" />
          </div>
          {!img && !error ? <p className="soft small">Loading…</p> : null}
          <p className="soft small">Drag to move your photo</p>
        </div>
        <div className="pe-controls">
          <label className="pe-slider">Zoom
            <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
          <label className="pe-slider">Straighten
            <input type="range" min={-45} max={45} step={0.5} value={straighten} onChange={(e) => setStraighten(Number(e.target.value))} />
          </label>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button type="button" className="btn btn-line btn-sm" onClick={() => setTurn((t) => (t + 3) % 4)}>↺ Rotate left</button>
            <button type="button" className="btn btn-line btn-sm" onClick={() => setTurn((t) => (t + 1) % 4)}>↻ Rotate right</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setZoom(1); setTurn(0); setStraighten(0); setOff({ x: 0, y: 0 }); }}>Reset</button>
          </div>
        </div>
        {error ? <p className="alert alert-err" role="alert">{error}</p> : null}
        <div className="pe-foot">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-gold" onClick={save} disabled={!img || busy}>{busy ? 'Saving…' : 'Save photo'}</button>
        </div>
      </div>
    </div>
  );
}
