import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Download, Plus, Pencil, Trash2, Copy, ArrowLeftRight, Archive, CheckCircle, PackageSearch, LayoutGrid, List, Share2 } from 'lucide-react';
import { useDB, api, stockState, categoryOf, suggestSku, uid, searchText, specList, can, useStaff, photoStep } from '../data/store';
import { ShareModal, type SharePreset } from './ShareModal';
import type { MovementType, Product } from '../data/types';
import { Modal, StockBadge, StatusBadge, Empty, useToast, inr, fmtDate } from '../components/ui';
import { PartImage } from '../components/PartImage';

const PAGE = 100;

export default function Products() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  const cat = sp.get('cat') ?? '';
  const sub = sp.get('sub') ?? '';
  const brand = sp.get('brand') ?? '';
  const stock = sp.get('stock') ?? '';
  const status = sp.get('status') ?? '';
  const [sel, setSel] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ k: keyof Product; dir: 1 | -1 }>({ k: 'createdAt', dir: -1 });
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [adjust, setAdjust] = useState<Product | null>(null);
  const [confirmDel, setConfirmDel] = useState<string[] | null>(null);
  const [share, setShare] = useState<SharePreset | null>(null);
  const staff = useStaff();
  const canCost = can('products.cost', staff);
  const canDel = can('products.delete', staff);
  const canEdit = can('products.edit', staff);
  const canShare = can('shares.manage', staff);
  const canStock = can('stock.post', staff);

  useEffect(() => setQ(sp.get('q') ?? ''), [sp]);
  useEffect(() => setPage(1), [q, cat, sub, brand, stock, status]);

  const setParam = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    v ? n.set(k, v) : n.delete(k);
    if (k === 'cat') n.delete('sub');
    setSp(n, { replace: true });
  };

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return db.products
      .filter((p) => {
        const hay = searchText(db, p);
        if (words.some((w) => !hay.includes(w))) return false;
        if (cat && p.categoryId !== cat) return false;
        if (sub && p.subcategory !== sub) return false;
        if (brand && p.brand !== brand) return false;
        if (status ? p.status !== status : p.status === 'archived') return false;
        const s = stockState(p);
        if (stock === 'alert' && s === 'ok') return false;
        if (stock && stock !== 'alert' && s !== stock) return false;
        return true;
      })
      .sort((a, b) => {
        const x = a[sort.k] as string | number, y = b[sort.k] as string | number;
        return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
      });
  }, [db, q, cat, sub, brand, stock, status, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const allSel = shown.length > 0 && shown.every((r) => sel.includes(r.id));
  const catObj = categoryOf(db, cat);

  const th = (k: keyof Product, label: string, cls = '') => (
    <th className={`sort ${cls}`} onClick={() => setSort((s) => ({ k, dir: s.k === k ? (-s.dir as 1 | -1) : 1 }))}>
      {label}{sort.k === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
    </th>
  );

  const exportCsv = () => {
    const cols: (keyof Product)[] = ['sku', 'name', 'brand', 'subcategory', 'modelRef', 'stockQty', 'unit', 'reorderLevel', 'location', ...(canCost ? ['costPrice' as const] : []), 'sellingPrice', 'status'];
    const lines = [['category', ...cols, 'specifications'].join(',')].concat(
      rows.map((p) => [categoryOf(db, p.categoryId)?.name ?? '', ...cols.map((c) => p[c] ?? ''), specList(db, p).map((x) => `${x.label}: ${x.value}`).join(' | ')].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `pushpak-items-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    toast(`Exported ${rows.length} items`);
  };

  const duplicate = async (p: Product) => {
    const copy: Product = { ...p, id: uid('prd'), sku: suggestSku(db, p.categoryId, p.subcategory), name: `${p.name} (copy)`, stockQty: 0, status: 'draft', images: [...p.images] };
    await api.saveProduct(copy);
    toast(`Duplicated as ${copy.sku} (draft)`);
    nav(`/admin/products/${copy.id}`);
  };

  const counts = {
    all: db.products.filter((p) => p.status !== 'archived').length,
    low: db.products.filter((p) => p.status !== 'archived' && stockState(p) === 'low').length,
    out: db.products.filter((p) => p.status !== 'archived' && stockState(p) === 'out').length,
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Item Master</h1><p className="muted">All spare parts with specifications, photos, stock and pricing.</p></div>
        <div className="row gap">
          <button className="btn" onClick={exportCsv}><Download size={15} />Export CSV</button>
          <Link to="/admin/products/new" className="btn primary"><Plus size={15} />New item</Link>
        </div>
      </div>

      {photoStep && <p className="muted tiny">Moving photos to storage: {photoStep} items. You can keep working, just leave the app open.</p>}

      <div className="tabs">
        <button className={!stock ? 'on' : ''} onClick={() => setParam('stock', '')}>All items <em>{counts.all}</em></button>
        <button className={stock === 'alert' ? 'on' : ''} onClick={() => setParam('stock', 'alert')}>Needs attention <em>{counts.low + counts.out}</em></button>
        <button className={stock === 'low' ? 'on' : ''} onClick={() => setParam('stock', 'low')}>Low stock <em>{counts.low}</em></button>
        <button className={stock === 'out' ? 'on' : ''} onClick={() => setParam('stock', 'out')}>Out of stock <em>{counts.out}</em></button>
      </div>

      <div className="card flush">
        <div className="toolbar">
          <div className="search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Part ID, name, model, size, location…" /></div>
          <select value={cat} onChange={(e) => setParam('cat', e.target.value)}>
            <option value="">All categories</option>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={sub} onChange={(e) => setParam('sub', e.target.value)} disabled={!catObj}>
            <option value="">All sub-categories</option>{catObj?.subcategories.map((s) => <option key={s.name}>{s.name}</option>)}
          </select>
          <select value={brand} onChange={(e) => setParam('brand', e.target.value)}>
            <option value="">All brands</option>{db.brands.map((b) => <option key={b.id}>{b.name}</option>)}
          </select>
          <select value={status} onChange={(e) => setParam('status', e.target.value)}>
            <option value="">Active + Draft</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option>
          </select>
          {canShare && (cat || brand) && <button className="btn sm" onClick={() => setShare(cat ? { scope: 'category', refIds: [cat], label: `All ${catObj?.name} items` } : { scope: 'brand', refIds: [brand], label: `All ${brand} items` })}><Share2 size={14} />Share this {cat ? 'category' : 'brand'}</button>}
          {(q || cat || brand || stock || status) && <button className="btn ghost sm" onClick={() => { setQ(''); setSp({}, { replace: true }); }}>Clear</button>}
          <div className="seg">
            <button className={view === 'table' ? 'on' : ''} onClick={() => setView('table')} title="Table"><List size={15} /></button>
            <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} title="Cards"><LayoutGrid size={15} /></button>
          </div>
        </div>

        {sel.length > 0 && (
          <div className="bulkbar">
            <b>{sel.length} selected</b>
            {canShare && <button className="btn sm" onClick={() => setShare({ scope: 'selection', refIds: sel, label: `${sel.length} selected items` })}><Share2 size={14} />Share selected</button>}
            {canDel && <>
            <button className="btn sm" onClick={async () => { await api.setStatus(sel, 'active'); toast('Marked active'); setSel([]); }}><CheckCircle size={14} />Mark active</button>
            <button className="btn sm" onClick={async () => { await api.setStatus(sel, 'archived'); toast('Archived'); setSel([]); }}><Archive size={14} />Archive</button>
            <button className="btn sm danger" onClick={() => setConfirmDel(sel)}><Trash2 size={14} />Delete</button></>}
            <button className="btn ghost sm" onClick={() => setSel([])}>Cancel</button>
          </div>
        )}

        {rows.length === 0 ? (
          <Empty icon={<PackageSearch size={36} />} title="No items match these filters" text="Try clearing filters or add a new item." action={<Link to="/admin/products/new" className="btn primary">+ New item</Link>} />
        ) : view === 'table' ? (<>
          <div className="m-items">
            {shown.map((p) => {
              const c = categoryOf(db, p.categoryId);
              return (
                <div key={p.id} className="m-item">
                  <Link to={`/admin/products/${p.id}`} className="m-item-main">
                    <PartImage product={p} category={c} className="thumb" />
                    <div className="grow">
                      <b>{p.name}</b>
                      <small className="mono muted">{p.sku} · {p.brand}</small>
                      <div className="row gap"><StockBadge p={p} /><span className="m-price">{p.priceOnRequest ? 'On request' : inr(p.sellingPrice)}</span>{p.status !== 'active' && <StatusBadge value={p.status} />}</div>
                    </div>
                  </Link>
                  <div className="m-item-act">
                    {canShare && <button className="btn sm" onClick={() => setShare({ scope: 'product', refIds: [p.id], label: `${p.name} (${p.sku})` })}><Share2 size={14} />Share</button>}
                    {canStock && <button className="btn sm" onClick={() => setAdjust(p)}><ArrowLeftRight size={14} />Stock</button>}
                    <Link className="btn sm" to={`/admin/products/${p.id}`}><Pencil size={14} />Edit</Link>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="tbl-wrap d-only">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="chk"><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? sel.filter((x) => !shown.some((s) => s.id === x)) : [...new Set([...sel, ...shown.map((s) => s.id)])])} /></th>
                  <th></th>{th('sku', 'Part ID')}{th('name', 'Item name')}<th>Category</th>{th('brand', 'Brand')}<th>Spec</th>{th('stockQty', 'Stock', 'num')}<th>Location</th>{th('sellingPrice', 'Price', 'num')}<th>Status</th><th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const c = categoryOf(db, p.categoryId);
                  return (
                    <tr key={p.id} className={sel.includes(p.id) ? 'sel' : ''}>
                      <td className="chk"><input type="checkbox" checked={sel.includes(p.id)} onChange={() => setSel((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} /></td>
                      <td><PartImage product={p} category={c} className="thumb" /></td>
                      <td className="mono"><Link to={`/admin/products/${p.id}`} className="link">{p.sku}</Link></td>
                      <td><b className="nm">{p.name}</b><small className="muted">{p.modelRef}</small></td>
                      <td><span className="dot" style={{ background: c?.color }} />{c?.name}<small className="muted">{p.subcategory}</small></td>
                      <td>{p.brand}</td>
                      <td className="muted">{specList(db, p, true)[0]?.value ?? '—'}</td>
                      <td className="num"><StockBadge p={p} showQty={false} /><b className={`qty ${stockState(p)}`}>{p.stockQty}</b> <small className="muted">{p.unit}</small></td>
                      <td className="mono muted">{p.location || '—'}</td>
                      <td className="num">{p.priceOnRequest ? <span className="muted">On request</span> : inr(p.sellingPrice)}</td>
                      <td><StatusBadge value={p.status} /></td>
                      <td className="actions">
                        {canShare && <button className="icon-btn" title="Share privately" onClick={() => setShare({ scope: 'product', refIds: [p.id], label: `${p.name} (${p.sku})` })}><Share2 size={15} /></button>}
                        {canStock && <button className="icon-btn" title="Stock in / out" onClick={() => setAdjust(p)}><ArrowLeftRight size={15} /></button>}
                        <button className="icon-btn" title="Edit" onClick={() => nav(`/admin/products/${p.id}`)}><Pencil size={15} /></button>
                        {canEdit && <button className="icon-btn" title="Duplicate" onClick={() => duplicate(p)}><Copy size={15} /></button>}
                        {canDel && <button className="icon-btn danger" title="Delete" onClick={() => setConfirmDel([p.id])}><Trash2 size={15} /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>) : (
          <div className="admin-grid">
            {shown.map((p) => {
              const c = categoryOf(db, p.categoryId);
              return (
                <div key={p.id} className="a-card">
                  <Link to={`/admin/products/${p.id}`}><PartImage product={p} category={c} className="a-img" /></Link>
                  <div className="a-body">
                    <small className="mono muted">{p.sku} · {p.brand}</small>
                    <b>{p.name}</b>
                    <small className="muted">{c?.name} / {p.subcategory}</small>
                    <div className="row between"><StockBadge p={p} /><span className="tiny muted">Updated {fmtDate(p.updatedAt)}</span></div>
                    <div className="row gap"><button className="btn sm" onClick={() => setAdjust(p)}>Stock</button><Link className="btn sm" to={`/admin/products/${p.id}`}>Edit</Link></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pager">
          <span className="muted">Showing {(page - 1) * PAGE + (rows.length ? 1 : 0)}–{Math.min(page * PAGE, rows.length)} of {rows.length}</span>
          <div className="row gap">
            <button className="btn sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Prev</button>
            {Array.from({ length: pages }, (_, i) => <button key={i} className={`btn sm ${page === i + 1 ? 'primary' : ''}`} onClick={() => setPage(i + 1)}>{i + 1}</button>)}
            <button className="btn sm" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </div>

      <StockModal product={adjust} onClose={() => setAdjust(null)} />
      <ShareModal preset={share} onClose={() => setShare(null)} />

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete items?" width={420}
        footer={<><button className="btn" onClick={() => setConfirmDel(null)}>Cancel</button>
          <button className="btn danger solid" onClick={async () => { await api.deleteProducts(confirmDel!); toast(`${confirmDel!.length} item(s) deleted`); setSel([]); setConfirmDel(null); }}>Delete</button></>}>
        <p>This will permanently remove <b>{confirmDel?.length}</b> item(s) from the item master. Consider <b>Archive</b> instead to keep history.</p>
      </Modal>
    </div>
  );
}

export function StockModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const toast = useToast();
  const [type, setType] = useState<MovementType>('IN');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('Purchase receipt');
  const [ref, setRef] = useState('');
  useEffect(() => { setType('IN'); setQty(1); setReason('Purchase receipt'); setRef(''); }, [product]);
  if (!product) return null;
  const after = type === 'IN' ? product.stockQty + qty : type === 'OUT' ? Math.max(0, product.stockQty - qty) : qty;
  const reasons = { IN: ['Purchase receipt', 'Customer return', 'Transfer in'], OUT: ['Counter sale', 'Service job', 'Damaged / scrap', 'Transfer out'], ADJUST: ['Physical stock count', 'Correction'] };
  return (
    <Modal open onClose={onClose} title={<>Stock movement · <span className="mono">{product.sku}</span></>} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={async () => { await api.adjustStock(product.id, type, qty, reason, ref); toast(`Stock updated: ${product.sku} → ${after} ${product.unit}`); onClose(); }}>Post entry</button></>}>
      <p className="muted" style={{ marginTop: 0 }}>{product.name} · current stock <b>{product.stockQty} {product.unit}</b></p>
      <div className="seg wide">
        {(['IN', 'OUT', 'ADJUST'] as MovementType[]).map((t) => (
          <button key={t} className={type === t ? 'on' : ''} onClick={() => { setType(t); setReason(reasons[t][0]); setQty(t === 'ADJUST' ? product.stockQty : 1); }}>
            {t === 'IN' ? 'Stock In' : t === 'OUT' ? 'Stock Out' : 'Set count'}
          </button>
        ))}
      </div>
      <div className="form-grid two">
        <label className="field"><span>{type === 'ADJUST' ? 'Counted quantity' : 'Quantity'}</span><input type="number" min={0} value={qty} onChange={(e) => setQty(Math.max(0, +e.target.value))} /></label>
        <label className="field"><span>Reason</span><select value={reason} onChange={(e) => setReason(e.target.value)}>{reasons[type].map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="field span2"><span>Reference (Invoice / GRN / Job no.)</span><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. GRN-901" /></label>
      </div>
      <div className="after">Balance after entry: <b className={after <= 0 ? 'red' : after <= product.reorderLevel ? 'amber' : 'green'}>{after} {product.unit}</b></div>
    </Modal>
  );
}
