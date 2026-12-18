'use client';
// Cloudflare Turnstile ("are you human?") for React forms. Loads /turnstile.js once and mounts a mostly invisible widget.
// Usage: const h = useHuman(); <div ref={h.box} />; const token = await h.token(); ... h.reset();
import { useEffect, useRef } from 'react';

type Human = { mount: (el: HTMLElement) => Promise<string>; token: (id: Promise<string>) => Promise<string>; reset: (id: Promise<string>) => void };
declare global { interface Window { spotyHuman?: Human } }

function loadHuman(): Promise<Human> {
  if (window.spotyHuman) return Promise.resolve(window.spotyHuman);
  return new Promise((resolve, reject) => {
    let s = document.querySelector<HTMLScriptElement>('script[data-spoty-human]');
    const fresh = !s;
    if (!s) { s = document.createElement('script'); s.src = '/turnstile.js'; s.async = true; s.setAttribute('data-spoty-human', '1'); }
    s.addEventListener('load', () => (window.spotyHuman ? resolve(window.spotyHuman) : reject(new Error('no check'))));
    s.addEventListener('error', () => reject(new Error('check failed to load')));
    if (fresh) document.head.appendChild(s);
    else if (window.spotyHuman) resolve(window.spotyHuman);
  });
}

export function useHuman() {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<Promise<string> | null>(null);
  const api = useRef<Human | null>(null);
  useEffect(() => {
    let live = true;
    loadHuman().then((h) => { if (!live || !box.current) return; api.current = h; widget.current = h.mount(box.current); }).catch(() => { /* the server decides what to do without a pass */ });
    return () => { live = false; };
  }, []);
  return {
    box,
    token: async () => (api.current && widget.current ? api.current.token(widget.current) : ''),
    reset: () => { if (api.current && widget.current) api.current.reset(widget.current); }
  };
}
