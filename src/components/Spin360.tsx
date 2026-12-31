import { servedUrl } from '../data/supabase';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, RotateCw, X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Category, Product } from '../data/types';
import { PartImage } from './PartImage';

const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * 360° view. With uploaded frames: drag / swipe to turn the real part, auto-spin, zoom.
 * Without frames: the part's schematic on a turntable, so every item can still be turned around.
 */
export function Spin360({ p, category, height }: { p: Product; category?: Category; height?: number }) {
  const frames = (p.spin360?.frames ?? []).map(servedUrl);
  const real = frames.length > 0;
  const n = real ? frames.length : 72; // schematic: 5° steps
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [zoom, setZoom] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(0);
  const [touched, setTouched] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; idx: number; pan: { x: number; y: number }; moved: boolean } | null>(null);

  // load every frame before spinning, so turning is smooth
  useEffect(() => {
    if (!real) return;
    setLoaded(0);
    let alive = true;
    const imgs = frames.map((src) => { const im = new Image(); im.onload = im.onerror = () => alive && setLoaded((x) => x + 1); im.src = src; return im; });
    return () => { alive = false; imgs.forEach((im) => { im.onload = im.onerror = null; }); };
  }, [frames.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = !real || loaded >= frames.length;

  useEffect(() => {
    if (!playing || !ready || zoom) return;
    const t = setInterval(() => setIdx((i) => mod(i + 1, n)), real ? 90 : 40);
    return () => clearInterval(t);
  }, [playing, ready, zoom, n, real]);

  const pxPerStep = () => Math.max(3, (stage.current?.clientWidth ?? 600) / n / (real ? 0.8 : 0.5));
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, idx, pan, moved: false };
    setPlaying(false); setTouched(true);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) > 3) d.moved = true;
    if (zoom) setPan({ x: d.pan.x + dx, y: d.pan.y + dy });
    else setIdx(mod(d.idx - Math.round(dx / pxPerStep()), n));
  };
  const up = () => { drag.current = null; };
  const step = (k: number) => { setPlaying(false); setIdx((i) => mod(i + k * (real ? 1 : 6), n)); };
  const toggleZoom = () => { setZoom((z) => !z); setPan({ x: 0, y: 0 }); setPlaying(false); };
  const angle = Math.round((idx / n) * 360);

  return (
    <div className="spin" style={height ? { height } : undefined}
      tabIndex={0} onKeyDown={(e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); }}>
      <div ref={stage} className={`spin-stage ${zoom ? 'zoomed' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onDoubleClick={toggleZoom}>
        {real ? (
          <>
            {ready && <img src={frames[idx]} alt={`${p.name} – ${angle}°`} draggable={false}
              style={{ transform: zoom ? `translate(${pan.x}px, ${pan.y}px) scale(2.2)` : undefined }} />}
            {!ready && <div className="spin-load"><RotateCw size={26} className="spinning" /><span>Loading 360° view… {Math.round((loaded / frames.length) * 100)}%</span></div>}
          </>
        ) : (
          <div className="turntable" style={{ transform: `${zoom ? `translate(${pan.x}px, ${pan.y}px) scale(1.6) ` : ''}rotateY(${-angle}deg)` }}>
            {['Front', 'Side', 'Back', 'Side'].map((v, i) => (
              <div key={i} className="tt-face" style={{ transform: `rotateY(${i * 90}deg) translateZ(var(--tt-r))` }}>
                <PartImage product={p} category={category} view={v} />
              </div>
            ))}
          </div>
        )}
        <span className="spin-badge"><RotateCw size={13} />360°{!real && ' · schematic'}</span>
        {!touched && !zoom && <span className="spin-hint">Drag to turn</span>}
      </div>
      <div className="spin-bar">
        <button className="icon-btn" onClick={() => step(-1)} aria-label="Turn left"><ChevronLeft size={18} /></button>
        <button className="icon-btn" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <input type="range" min={0} max={n - 1} value={idx} aria-label="Angle" onChange={(e) => { setPlaying(false); setIdx(+e.target.value); }} />
        <span className="mono spin-deg">{angle}°</span>
        <button className="icon-btn" onClick={toggleZoom} aria-label={zoom ? 'Zoom out' : 'Zoom in'}>{zoom ? <ZoomOut size={16} /> : <ZoomIn size={16} />}</button>
        <button className="icon-btn" onClick={() => step(1)} aria-label="Turn right"><ChevronRight size={18} /></button>
      </div>
    </div>
  );
}

/** Full-screen 360° view over whatever is open (product post, admin form). */
export function Spin360Modal({ p, category, onClose }: { p: Product; category?: Category; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return createPortal(
    <div className="spin-ov" onMouseDown={onClose}>
      <div className="spin-box" onMouseDown={(e) => e.stopPropagation()}>
        <div className="spin-head">
          <div><b>{p.name}</b><small className="mono">{p.brand} · {p.sku}</small></div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <Spin360 p={p} category={category} />
        {!p.spin360?.frames.length && <p className="spin-note">Real 360° photos of this part are coming soon. Ask us on WhatsApp for live photos.</p>}
      </div>
    </div>,
    document.body,
  );
}
