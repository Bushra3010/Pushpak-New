import { useEffect, useMemo } from 'react';

/**
 * Content protection for the catalogue (best effort — browsers cannot fully block screenshots):
 * - blocks right-click, drag, text selection, copy, save (Ctrl/Cmd+S), print (Ctrl/Cmd+P), view-source
 * - blurs the page when PrintScreen / macOS screenshot keys are pressed or the tab is hidden
 * - hides everything when printing
 */
export function useProtection(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add('protected');
    let t: number | undefined;
    const blur = (ms = 1500) => {
      root.classList.add('shield');
      window.clearTimeout(t);
      t = window.setTimeout(() => root.classList.remove('shield'), ms);
    };
    const stop = (e: Event) => e.preventDefault();
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'PrintScreen' || k === 'snapshot') { blur(2500); navigator.clipboard?.writeText('').catch(() => {}); e.preventDefault(); }
      if (e.metaKey && e.shiftKey) blur(2500); // macOS Cmd+Shift+3/4/5
      const inField = (e.target as HTMLElement)?.closest?.('input, textarea');
      if (mod && (['s', 'p', 'u'].includes(k) || (!inField && ['c', 'a'].includes(k)))) e.preventDefault();
      if (e.key === 'F12') e.preventDefault();
    };
    const vis = () => (document.hidden ? root.classList.add('shield') : root.classList.remove('shield'));
    document.addEventListener('contextmenu', stop);
    document.addEventListener('dragstart', stop);
    document.addEventListener('copy', stop);
    document.addEventListener('keydown', key, true);
    document.addEventListener('keyup', (e) => { if (e.key === 'PrintScreen') blur(2500); });
    document.addEventListener('visibilitychange', vis);
    return () => {
      root.classList.remove('protected', 'shield');
      document.removeEventListener('contextmenu', stop);
      document.removeEventListener('dragstart', stop);
      document.removeEventListener('copy', stop);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [enabled]);
}

/** Tiled SVG watermark (viewer name + mobile + date) used as a CSS background on photos. */
export function useWatermark(text: string | null) {
  return useMemo(() => {
    if (!text) return 'none';
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='260' height='150'><text x='10' y='90' transform='rotate(-24 130 75)' font-family='Inter,Arial' font-size='13' font-weight='600' fill='rgba(15,40,110,0.16)'>${esc}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [text]);
}
