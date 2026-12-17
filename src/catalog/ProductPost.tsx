import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, Plus, Minus, Share2, X, Check, RotateCw } from 'lucide-react';
import { useDB, categoryOf, specList, stockState, useCustomer } from '../data/store';
import type { Customer, DB, Product } from '../data/types';
import { PartImage } from '../components/PartImage';
import { Spin360Modal } from '../components/Spin360';
import { useToast, inr } from '../components/ui';
import { useSite, waLink } from './SiteLayout';

export function visibleProducts(db: DB, cust?: Customer) {
  return db.products.filter((p) => p.status === 'active' && categoryOf(db, p.categoryId)?.active && (!cust || !cust.allowedCategoryIds.length || cust.allowedCategoryIds.includes(p.categoryId)));
}
export function priceLabel(db: DB, p: Product, cust?: Customer) {
  const show = db.settings.showPricesInCatalogue && (!cust || cust.canSeePrices) && !p.priceOnRequest && p.sellingPrice;
  return show ? inr(p.sellingPrice) : 'Price on request';
}
export const productLink = (p: Product) => `${location.origin}${location.pathname}#/catalogue?p=${p.id}`;
const waText = (p: Product, cust?: Customer) => `Hello Pushpak, I want this part:\n${p.name}\nPart ID: ${p.sku}${p.modelRef ? `\nModel: ${p.modelRef}` : ''}${cust ? `\n— ${cust.name} (${cust.phone})` : ''}`;

/** Instagram-style swipe gallery: swipe / arrows / dots, counter, photo labels. */
export function Carousel({ p, onlyPhotoId, compact = false }: { p: Product; onlyPhotoId?: string; compact?: boolean }) {
  const db = useDB();
  const c = categoryOf(db, p.categoryId);
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [spin, setSpin] = useState(false);
  const imgs = onlyPhotoId ? p.images.filter((x) => x.id === onlyPhotoId) : p.images;
  const slides = imgs.length ? imgs.map((im) => ({ key: im.id, label: im.label, idx: p.images.indexOf(im) })) : ['Front', 'Side', 'Back', 'Dimensions'].map((v) => ({ key: v, label: v, idx: -1 }));
  const go = (n: number) => { const el = ref.current; if (!el) return; const t = Math.max(0, Math.min(slides.length - 1, n)); el.scrollTo({ left: t * el.clientWidth, behavior: 'smooth' }); };
  return (
    <div className={`carousel ${compact ? 'compact' : ''}`}>
      <div className="c-track" ref={ref} onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / el.clientWidth)); }}>
        {slides.map((s) => (
          <div className="c-slide wm" key={s.key}>
            {s.idx >= 0 ? <PartImage product={p} category={c} index={s.idx} /> : <PartImage product={p} category={c} view={s.label} />}
          </div>
        ))}
      </div>
      {slides.length > 1 && <>
        <span className="c-count">{i + 1}/{slides.length}</span>
        {!compact && <><button className="c-nav l" onClick={(e) => { e.stopPropagation(); go(i - 1); }} disabled={i === 0}><ChevronLeft size={18} /></button>
          <button className="c-nav r" onClick={(e) => { e.stopPropagation(); go(i + 1); }} disabled={i === slides.length - 1}><ChevronRight size={18} /></button></>}
        <div className="c-dots">{slides.map((s, j) => <i key={s.key} className={j === i ? 'on' : ''} onClick={(e) => { e.stopPropagation(); go(j); }} />)}</div>
      </>}
      {!compact && <span className="c-label">{slides[i]?.label}{!imgs.length ? ' · schematic' : ''}</span>}
      {!compact && !onlyPhotoId && <button className="btn-360" onClick={(e) => { e.stopPropagation(); setSpin(true); }} aria-label="Open 360° view"><RotateCw size={14} />360°</button>}
      {compact && !!p.spin360?.frames.length && <span className="tag-360"><RotateCw size={11} />360°</span>}
      {spin && <Spin360Modal p={p} category={c} onClose={() => setSpin(false)} />}
    </div>
  );
}

/** Caption with "… more" like Instagram. */
export function MoreText({ text, lines = 2 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <div className="more-text">
      <p style={open ? undefined : { WebkitLineClamp: lines }} className={open ? 'open' : 'clamp'}>{text}</p>
      <button className="more-btn" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? 'less' : 'more'}</button>
    </div>
  );
}

export function ProductCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  const db = useDB();
  const cust = useCustomer();
  const { add, lines } = useSite();
  const st = stockState(p);
  const inList = lines.find((l) => l.productId === p.id)?.qty ?? 0;
  const card = specList(db, p, true).slice(0, 3);
  return (
    <article className="p-card" onClick={onOpen}>
      <div className="p-media">
        <Carousel p={p} compact />
        <span className="p-sub">{p.subcategory}</span>
        {db.settings.showStockInCatalogue && <span className={`p-avail ${st}`}>{st === 'out' ? 'Out of stock' : st === 'low' ? 'Limited' : 'In stock'}</span>}
      </div>
      <div className="p-body">
        <small className="mono muted"><span className="p-brand">{p.brand} · </span>{p.sku}</small>
        <h4>{p.name}</h4>
        <p className="p-spec1">{[...card.slice(0, 2).map((x) => x.value), p.modelRef].filter(Boolean).slice(0, 2).join(' · ')}</p>
        <button className="p-more" onClick={(e) => { e.stopPropagation(); onOpen(); }}>View details →</button>
        <dl>
          {p.modelRef && <><dt>Model / Ref</dt><dd>{p.modelRef}</dd></>}
          {card.flatMap((x, i) => [<dt key={`l${i}`}>{x.label}</dt>, <dd key={`v${i}`}>{x.value}</dd>])}
        </dl>
        <div className="p-foot" onClick={(e) => e.stopPropagation()}>
          <div className="row between"><span className="price">{priceLabel(db, p, cust)}</span><button className="link" onClick={onOpen}>View details</button></div>
          <div className="row gap">
            <a className="btn sm wa" href={waLink(db.settings.whatsapp, waText(p, cust))} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={14} /><span>WhatsApp</span></a>
            <button className={`btn sm ${inList ? 'added' : 'primary'}`} onClick={() => add(p)}>{inList ? <><Check size={14} />In list ({inList})</> : <><Plus size={14} />Add to list</>}</button>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Full product view styled like a social post. */
export function ProductPost({ p, onClose, onOpen, onlyPhotoId }: { p: Product; onClose: () => void; onOpen?: (p: Product) => void; onlyPhotoId?: string }) {
  const db = useDB();
  const cust = useCustomer();
  const toast = useToast();
  const { add } = useSite();
  const c = categoryOf(db, p.categoryId);
  const [qty, setQty] = useState(1);
  const st = stockState(p);
  const specs = specList(db, p);
  const related = visibleProducts(db, cust).filter((x) => x.id !== p.id && x.categoryId === p.categoryId).slice(0, 6);
  useEffect(() => { setQty(1); }, [p.id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);

  return (
    <div className="overlay post-ov" onMouseDown={onClose}>
      <div className="post" onMouseDown={(e) => e.stopPropagation()}>
        <button className="post-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <div className="post-media"><Carousel p={p} onlyPhotoId={onlyPhotoId} /></div>
        <div className="post-side">
          <div className="post-head">
            <span className="post-av" style={{ background: c?.color }}>{p.brand[0]}</span>
            <div><b>{p.brand}</b><small>{c?.name} · {p.subcategory}</small></div>
            {db.settings.showStockInCatalogue && <span className={`p-avail static ${st}`}>{st === 'out' ? 'Out of stock' : st === 'low' ? 'Limited stock' : 'In stock'}</span>}
          </div>
          <div className="post-body">
            <div className="uid-bar">PART ID <b className="mono">{p.sku}</b>{p.modelRef && <> · Ref {p.modelRef}</>}</div>
            <h2 className="d-title">{p.name}</h2>
            <p className="price-line"><b>{priceLabel(db, p, cust)}</b>{priceLabel(db, p, cust) !== 'Price on request' && <small className="muted"> incl. GST · per {p.unit}</small>}</p>
            <MoreText text={p.description} lines={3} />
            {specs.length > 0 && (
              <table className="spec"><tbody>{specs.map((x, i) => <tr key={i}><th>{x.label}</th><td>{x.value}</td></tr>)}</tbody></table>
            )}
            {related.length > 0 && onOpen && (
              <>
                <h4 className="sub-h">More in {c?.name}</h4>
                <div className="rel-strip">{related.map((r) => <button key={r.id} className="rel" onClick={() => onOpen(r)}><div className="wm"><PartImage product={r} category={c} /></div><small className="mono muted">{r.sku}</small><b>{r.name}</b></button>)}</div>
              </>
            )}
          </div>
          <div className="post-actions">
            <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></button><input type="number" value={qty} min={1} onChange={(e) => setQty(Math.max(1, +e.target.value))} /><button onClick={() => setQty(qty + 1)}><Plus size={14} /></button></div>
            <button className="btn primary grow" onClick={() => { add(p, qty); toast(`${p.name} added to enquiry list`); }}><Plus size={16} />Add to list</button>
            <a className="btn wa" href={waLink(db.settings.whatsapp, waText(p, cust))} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>
            {cust?.canShare && (
              <button className="btn" title="Share with another customer" onClick={() => { navigator.clipboard?.writeText(`${p.name} (${p.sku})\n${productLink(p)}\nOpens with your mobile number.`); toast('Link copied'); }}><Share2 size={16} /></button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
