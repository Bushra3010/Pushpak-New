import { servedUrl } from '../data/supabase';
import type { Category, Product, ShapeKind } from '../data/types';

/** Shows the product's uploaded photo, or a clean schematic placeholder in demo mode. */
export function PartImage({ product, category, index = 0, className = '', view }: {
  product: Product; category?: Category; index?: number; className?: string; view?: string;
}) {
  const img = product.images[index];
  if (img) return <img src={servedUrl(img.src)} loading="lazy" decoding="async" alt={`${product.name} – ${img.label}`} className={`part-img ${className}`} draggable={false} />;
  const shape: ShapeKind = category?.subcategories.find((s) => s.name === product.subcategory)?.shape ?? 'box';
  const color = category?.color ?? '#475569';
  return (
    <div className={`part-img placeholder ${className}`} style={{ ['--c' as string]: color }}>
      <svg viewBox="0 0 200 150" aria-label={product.name}>
        <defs>
          <linearGradient id={`g-${product.id}`} x1="0" x2="1">
            <stop offset="0" stopColor={color} stopOpacity=".55" />
            <stop offset=".5" stopColor={color} stopOpacity=".9" />
            <stop offset="1" stopColor={color} stopOpacity=".5" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="132" rx="60" ry="6" fill="#0f172a" opacity=".08" />
        <Shape kind={shape} fill={`url(#g-${product.id})`} stroke={color} view={view} />
      </svg>
      <span className="ph-tag">{product.sku}</span>
    </div>
  );
}

function Shape({ kind, fill, stroke, view }: { kind: ShapeKind; fill: string; stroke: string; view?: string }) {
  const s = { fill, stroke, strokeWidth: 1.5 } as const;
  const side = view === 'Side';
  switch (kind) {
    case 'cylinder':
      return side ? (
        <g><rect x="45" y="55" width="110" height="46" rx="10" {...s} /><rect x="35" y="66" width="12" height="24" rx="3" fill="#94a3b8" /></g>
      ) : (
        <g><rect x="70" y="35" width="60" height="92" rx="8" {...s} /><ellipse cx="100" cy="35" rx="30" ry="8" fill="#cbd5e1" stroke={stroke} />
          <rect x="85" y="20" width="8" height="14" fill="#94a3b8" /><rect x="107" y="20" width="8" height="14" fill="#94a3b8" /></g>
      );
    case 'tank':
      return (
        <g><rect x="62" y="38" width="76" height="90" rx="30" {...s} /><rect x="90" y="20" width="20" height="20" rx="3" fill="#94a3b8" />
          <rect x="62" y="68" width="76" height="8" fill="#fff" opacity=".35" /></g>
      );
    case 'motor':
      return (
        <g><circle cx="100" cy="80" r="42" {...s} /><circle cx="100" cy="80" r="16" fill="#e2e8f0" stroke={stroke} />
          <rect x="138" y="76" width="34" height="8" rx="2" fill="#94a3b8" />
          {[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1="100" y1="80" x2={100 + 38 * Math.cos(i)} y2={80 + 38 * Math.sin(i)} stroke="#fff" opacity=".3" />)}</g>
      );
    case 'board':
      return (
        <g><rect x="35" y="35" width="130" height="85" rx="4" {...s} />
          <rect x="50" y="50" width="30" height="22" fill="#1e293b" /><rect x="95" y="48" width="18" height="18" fill="#1e293b" />
          <rect x="125" y="88" width="28" height="18" fill="#e2e8f0" /><circle cx="60" cy="100" r="7" fill="#e2e8f0" /><circle cx="80" cy="100" r="7" fill="#e2e8f0" />
          <path d="M80 61 H95 M113 57 H140 V88" stroke="#fff" opacity=".6" fill="none" /></g>
      );
    case 'coil':
      return (
        <g fill="none" stroke={stroke} strokeWidth="7" opacity=".85">
          <ellipse cx="100" cy="80" rx="58" ry="40" /><ellipse cx="100" cy="80" rx="46" ry="31" /><ellipse cx="100" cy="80" rx="34" ry="22" />
        </g>
      );
    case 'rod':
      return (
        <g><rect x="25" y="70" width="150" height="12" rx="6" {...s} /><rect x="25" y="92" width="150" height="12" rx="6" {...s} opacity=".7" />
          <circle cx="30" cy="76" r="9" fill="#e2e8f0" stroke={stroke} /><circle cx="170" cy="98" r="9" fill="#e2e8f0" stroke={stroke} /></g>
      );
    case 'gasket':
      return <rect x="45" y="30" width="110" height="95" rx="10" fill="none" stroke={stroke} strokeWidth="10" opacity=".8" />;
    case 'tool':
      return (
        <g><rect x="70" y="50" width="60" height="78" rx="10" {...s} /><rect x="80" y="62" width="40" height="22" rx="3" fill="#ecfeff" />
          <path d="M78 50 C70 10 130 10 122 50" fill="none" stroke={stroke} strokeWidth="10" /><circle cx="100" cy="106" r="10" fill="#e2e8f0" /></g>
      );
    default:
      return (
        <g><path d="M55 55 L100 35 L145 55 L145 110 L100 130 L55 110 Z" {...s} /><path d="M55 55 L100 75 L145 55 M100 75 V130" stroke="#fff" opacity=".5" fill="none" /></g>
      );
  }
}
