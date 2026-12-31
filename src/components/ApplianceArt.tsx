import { servedUrl } from '../data/supabase';
import { AirVent, Refrigerator, WashingMachine, Microwave, Spool, Cylinder, Wrench, Package } from 'lucide-react';
import type { Category } from '../data/types';

const ICONS = { ac: AirVent, fridge: Refrigerator, washer: WashingMachine, microwave: Microwave, coil: Spool, cylinder: Cylinder, tools: Wrench, box: Package };
/** Simple line icon for a category (used on the mobile view). */
export function CategoryIcon({ c, size = 24 }: { c: Category; size?: number }) {
  const I = ICONS[artFor(c) as keyof typeof ICONS] ?? Package;
  return <I size={size} strokeWidth={1.8} />;
}
/** Short name for small screens, e.g. "AC". */
export function categoryShort(c: Category) {
  return /air cond/i.test(c.name) ? 'AC' : /refrigerant/i.test(c.name) ? 'Refrigerant Gas' : c.name;
}

/** Heading used on the website, e.g. "AC Spare Parts". */
export function categoryLabel(c: Category) {
  if (/air cond/i.test(c.name)) return 'AC Spare Parts';
  if (/refrigerant/i.test(c.name)) return 'Refrigerant Gas';
  const appliance = ['fridge', 'washer', 'microwave'].includes(artFor(c));
  return appliance && !/parts$/i.test(c.name) ? `${c.name} Parts` : c.name;
}

/** Category cover: uploaded photo if any, otherwise a clean appliance illustration. */
export function CategoryCover({ c }: { c: Category }) {
  if (c.image) return <img className="cat-cover" src={servedUrl(c.image)} alt={c.name} draggable={false} />;
  const kind = artFor(c);
  return <div className="cat-cover art" style={{ ['--c' as string]: c.color }}><svg viewBox="0 0 240 160" aria-label={c.name}><Art kind={kind} /></svg></div>;
}

function artFor(c: Category) {
  const k = `${c.prefix} ${c.name}`.toLowerCase();
  if (/\bac\b|air cond/.test(k)) return 'ac';
  if (/rf|fridge|refriger(ator)/.test(k) && !/refrigerant/.test(k)) return 'fridge';
  if (/wm|washing/.test(k)) return 'washer';
  if (/mw|microwave|oven/.test(k)) return 'microwave';
  if (/cu|copper/.test(k)) return 'coil';
  if (/gas|refrigerant/.test(k)) return 'cylinder';
  if (/tl|tool/.test(k)) return 'tools';
  return 'box';
}

const steel = 'url(#steel)';
function Defs() {
  return (
    <defs>
      <linearGradient id="steel" x1="0" x2="1"><stop offset="0" stopColor="#e5e9f0" /><stop offset=".5" stopColor="#ffffff" /><stop offset="1" stopColor="#d5dbe5" /></linearGradient>
      <linearGradient id="dark" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3a4252" /><stop offset="1" stopColor="#1c222d" /></linearGradient>
      <linearGradient id="cu" x1="0" x2="1"><stop offset="0" stopColor="#b45309" /><stop offset=".5" stopColor="#f59e0b" /><stop offset="1" stopColor="#c2410c" /></linearGradient>
    </defs>
  );
}

function Art({ kind }: { kind: string }) {
  const sh = <ellipse cx="120" cy="148" rx="80" ry="6" fill="#0b1b3f" opacity=".08" />;
  switch (kind) {
    case 'ac':
      return <g><Defs />{sh}
        <rect x="22" y="48" width="196" height="62" rx="16" fill={steel} stroke="#c3cad6" />
        <rect x="22" y="92" width="196" height="18" rx="8" fill="#eef1f6" stroke="#c3cad6" />
        <path d="M40 101 H200" stroke="#aab3c2" strokeWidth="3" strokeLinecap="round" />
        <circle cx="196" cy="62" r="3" fill="#22c55e" /><rect x="150" y="58" width="34" height="8" rx="3" fill="#dfe4ec" />
        <path d="M60 122 q10 10 0 20 M100 122 q10 10 0 20 M140 122 q10 10 0 20 M180 122 q10 10 0 20" stroke="#93c5fd" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
      </g>;
    case 'fridge':
      return <g><Defs />{sh}
        <rect x="80" y="8" width="80" height="138" rx="8" fill={steel} stroke="#b8c0cc" />
        <path d="M80 56 H160" stroke="#b8c0cc" strokeWidth="2" />
        <rect x="146" y="20" width="5" height="26" rx="2" fill="#9aa4b4" /><rect x="146" y="66" width="5" height="44" rx="2" fill="#9aa4b4" />
        <rect x="92" y="20" width="24" height="18" rx="3" fill="url(#dark)" /><rect x="95" y="24" width="10" height="3" fill="#60a5fa" />
      </g>;
    case 'washer':
      return <g><Defs />{sh}
        <rect x="62" y="10" width="116" height="136" rx="10" fill={steel} stroke="#b8c0cc" />
        <path d="M62 34 H178" stroke="#c3cad6" strokeWidth="2" />
        <rect x="72" y="17" width="30" height="10" rx="3" fill="#dfe4ec" /><circle cx="160" cy="22" r="6" fill="#dfe4ec" stroke="#aab3c2" />
        <circle cx="120" cy="88" r="40" fill="#cfd6e1" stroke="#9aa4b4" strokeWidth="3" />
        <circle cx="120" cy="88" r="30" fill="url(#dark)" /><path d="M96 92 q24 -18 48 0 q-24 22 -48 0" fill="#60a5fa" opacity=".55" />
      </g>;
    case 'microwave':
      return <g><Defs />{sh}
        <rect x="22" y="34" width="196" height="106" rx="10" fill="url(#dark)" stroke="#111827" />
        <rect x="34" y="46" width="136" height="82" rx="6" fill="#0f141c" stroke="#3a4252" />
        <path d="M44 56 l30 0 M44 64 l18 0" stroke="#4b5563" strokeWidth="3" strokeLinecap="round" />
        <rect x="180" y="48" width="28" height="12" rx="2" fill="#0f141c" /><text x="186" y="57" fontSize="8" fill="#60a5fa" fontFamily="monospace">12:00</text>
        {[0, 1, 2, 3].map((r) => [0, 1].map((cc) => <rect key={`${r}${cc}`} x={182 + cc * 13} y={68 + r * 10} width="10" height="6" rx="1.5" fill="#4b5563" />))}
        <circle cx="194" cy="120" r="8" fill="#374151" stroke="#6b7280" />
      </g>;
    case 'coil':
      return <g><Defs />{sh}
        {[52, 44, 36, 28, 20].map((r, i) => <ellipse key={r} cx="120" cy="82" rx={r * 1.6} ry={r} fill="none" stroke="url(#cu)" strokeWidth="7" opacity={1 - i * .08} />)}
        <path d="M190 82 q20 0 26 30" stroke="url(#cu)" strokeWidth="7" fill="none" strokeLinecap="round" />
      </g>;
    case 'cylinder':
      return <g><Defs />{sh}
        <rect x="88" y="34" width="64" height="112" rx="26" fill="var(--c)" opacity=".9" />
        <rect x="88" y="34" width="64" height="112" rx="26" fill="url(#steel)" opacity=".25" />
        <rect x="88" y="78" width="64" height="12" fill="#fff" opacity=".5" />
        <rect x="108" y="14" width="24" height="22" rx="4" fill="#9aa4b4" /><rect x="100" y="10" width="40" height="8" rx="3" fill="#6b7280" />
      </g>;
    case 'tools':
      return <g><Defs />{sh}
        <rect x="70" y="40" width="64" height="100" rx="12" fill="#facc15" stroke="#ca8a04" />
        <rect x="80" y="52" width="44" height="26" rx="4" fill="#ecfeff" stroke="#94a3b8" /><text x="86" y="70" fontSize="12" fill="#0f172a" fontFamily="monospace">230V</text>
        <circle cx="102" cy="108" r="13" fill="#1f2937" /><path d="M84 40 C76 4 128 4 120 40" fill="none" stroke="#1f2937" strokeWidth="10" />
        <rect x="150" y="60" width="16" height="80" rx="4" fill="#1f2937" transform="rotate(18 158 100)" /><rect x="146" y="40" width="24" height="26" rx="4" fill="#ef4444" transform="rotate(18 158 53)" />
      </g>;
    default:
      return <g><Defs />{sh}<path d="M70 50 L120 28 L170 50 L170 118 L120 140 L70 118 Z" fill={steel} stroke="#b8c0cc" /><path d="M70 50 L120 72 L170 50 M120 72 V140" stroke="#b8c0cc" fill="none" /></g>;
  }
}
