// Decorative background: "+1 vote" tags and SPOTY rosettes drifting upwards, like votes coming in.
// Positions are fixed (not random) so the server and browser render the same thing.
const ITEMS = [
  { k: 'tag', t: '+1 vote', x: 6, s: 1.05, d: 19, delay: -2 },
  { k: 'mark', x: 14, s: 0.9, d: 24, delay: -14 },
  { k: 'tag', t: '+1', x: 22, s: 1.3, d: 16, delay: -9 },
  { k: 'tag', t: '+1 vote', x: 31, s: 0.85, d: 22, delay: -18 },
  { k: 'mark', x: 39, s: 1.25, d: 27, delay: -5 },
  { k: 'tag', t: '+1', x: 47, s: 0.95, d: 18, delay: -12 },
  { k: 'tag', t: '+1 vote', x: 55, s: 1.15, d: 21, delay: -1 },
  { k: 'mark', x: 63, s: 0.75, d: 20, delay: -16 },
  { k: 'tag', t: '+1', x: 71, s: 1.1, d: 17, delay: -6 },
  { k: 'tag', t: '+1 vote', x: 79, s: 0.9, d: 23, delay: -11 },
  { k: 'mark', x: 87, s: 1.05, d: 25, delay: -20 },
  { k: 'tag', t: '+1', x: 94, s: 0.85, d: 19, delay: -8 },
  { k: 'tag', t: '+1 vote', x: 10, s: 0.8, d: 26, delay: -22 },
  { k: 'mark', x: 50, s: 0.65, d: 30, delay: -26 },
  { k: 'tag', t: '+1 vote', x: 84, s: 1.0, d: 28, delay: -24 }
] as const;

export default function FloatingVotes() {
  return (
    <div className="fv" aria-hidden="true">
      {ITEMS.map((it, i) => (
        <span key={i} className={`fv-item ${it.k === 'mark' ? 'fv-mark' : 'fv-tag'}`}
          style={{ left: `${it.x}%`, ['--s' as string]: it.s, animationDuration: `${it.d}s`, animationDelay: `${it.delay}s` } as React.CSSProperties}>
          {it.k === 'mark' ? <img src="/assets/spoty-mark.svg" alt="" width={44} height={53} /> : ('t' in it ? it.t : '')}
        </span>
      ))}
    </div>
  );
}
