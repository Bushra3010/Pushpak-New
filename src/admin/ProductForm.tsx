import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, Wand2, Upload, Trash2, Star, AlertTriangle, ImagePlus, ArrowLeftRight } from 'lucide-react';
import { useDB, api, suggestSku, findDuplicates, categoryOf, uid } from '../data/store';
import type { Product, ProductImage } from '../data/types';
import { useToast, compressImage, StockBadge, fmtDate, inr } from '../components/ui';
import { PartImage } from '../components/PartImage';
import { StockModal } from './Products';

const blank = (): Product => ({
  id: uid('prd'), sku: '', name: '', categoryId: '', subcategory: '', brand: '', modelRef: '', description: '',
  capacity: '', dimensions: '', weight: '', colour: '', suitableFor: '', packUnit: '1 unit / pack', hsn: '',
  stockQty: 0, reorderLevel: 5, unit: 'pcs', location: '', costPrice: null, sellingPrice: null, priceOnRequest: false,
  images: [], tags: [], status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
});

const VIEWS = ['Front', 'Side', 'Back', 'Dimensions', 'Label / Nameplate', 'Other'];

export default function ProductForm() {
  const { id } = useParams();
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  const isNew = !existing;
  const [p, setP] = useState<Product>(() => existing ?? blank());
  const [autoSku, setAutoSku] = useState(isNew);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [activeImg, setActiveImg] = useState(0);
  const [stockOpen, setStockOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (existing) setP(existing); }, [id]); // eslint-disable-line
  // keep stock in sync after stock movement
  useEffect(() => { if (existing) setP((x) => ({ ...x, stockQty: existing.stockQty })); }, [existing?.stockQty]); // eslint-disable-line

  const cat = categoryOf(db, p.categoryId);
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (autoSku && p.categoryId && p.subcategory) setP((x) => ({ ...x, sku: suggestSku(db, x.categoryId, x.subcategory) }));
  }, [autoSku, p.categoryId, p.subcategory]); // eslint-disable-line

  const dup = useMemo(() => findDuplicates(db, p), [db, p.sku, p.name, p.brand, p.modelRef]); // eslint-disable-line
  const errors: Record<string, string> = {};
  if (!p.name.trim()) errors.name = 'Item name is required';
  if (!p.categoryId) errors.categoryId = 'Select a category';
  if (!p.subcategory) errors.subcategory = 'Select a sub-category';
  if (!p.sku.trim()) errors.sku = 'Part ID is required';
  else if (dup.skuTaken) errors.sku = `Part ID already used by "${dup.skuTaken.name}"`;
  if (!p.brand) errors.brand = 'Select a brand';
  const valid = Object.keys(errors).length === 0;
  const err = (k: string) => touched && errors[k] ? <em className="err">{errors[k]}</em> : null;

  const movements = existing ? db.movements.filter((m) => m.productId === existing.id).slice(0, 8) : [];

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const list: ProductImage[] = [];
    for (const f of Array.from(files).slice(0, 8)) {
      if (!f.type.startsWith('image/')) continue;
      const src = await compressImage(f);
      list.push({ id: uid('img'), label: VIEWS[(p.images.length + list.length) % VIEWS.length], src });
    }
    setP((x) => ({ ...x, images: [...x.images, ...list] }));
    if (list.length) toast(`${list.length} photo(s) added`);
  };

  const save = async (status?: Product['status']) => {
    setTouched(true);
    if (!valid) { toast('Please fix the highlighted fields', 'warn'); return; }
    setSaving(true);
    const rec = await api.saveProduct({ ...p, sku: p.sku.trim().toUpperCase(), status: status ?? p.status });
    setSaving(false);
    toast(isNew ? `Item ${rec.sku} created` : `Item ${rec.sku} saved`);
    nav('/admin/products');
  };

  return (
    <div className="page">
      <div className="page-head sticky">
        <div className="row gap">
          <Link to="/admin/products" className="icon-btn"><ArrowLeft size={18} /></Link>
          <div><h1>{isNew ? 'New item' : p.name || 'Edit item'}</h1>
            <p className="muted">{isNew ? 'Create a new spare part in the item master' : <>Part ID <span className="mono">{existing!.sku}</span> · last updated {fmtDate(existing!.updatedAt, true)}</>}</p></div>
        </div>
        <div className="row gap">
          {!isNew && <button className="btn" onClick={() => setStockOpen(true)}><ArrowLeftRight size={15} />Stock in/out</button>}
          {isNew && <button className="btn" onClick={() => save('draft')} disabled={saving}>Save as draft</button>}
          <button className="btn primary" onClick={() => save()} disabled={saving}><Save size={15} />{saving ? 'Saving…' : 'Save item'}</button>
        </div>
      </div>

      {(dup.similar.length > 0) && (
        <div className="alert warn"><AlertTriangle size={16} />
          <span>Possible duplicate: {dup.similar.map((s) => <Link key={s.id} className="link mono" to={`/admin/products/${s.id}`}>{s.sku}</Link>)} has the same name, brand and model.</span>
        </div>
      )}

      <div className="form-layout">
        <div className="form-main">
          <section className="card">
            <div className="card-head"><h3>1 · Basic information</h3></div>
            <div className="form-grid">
              <label className="field span2"><span>Item name *</span><input value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Dual Run Capacitor" />{err('name')}</label>
              <label className="field"><span>Category *</span>
                <select value={p.categoryId} onChange={(e) => setP((x) => ({ ...x, categoryId: e.target.value, subcategory: '' }))}>
                  <option value="">Select…</option>{db.categories.filter((c) => c.active || c.id === p.categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>{err('categoryId')}</label>
              <label className="field"><span>Sub-category *</span>
                <select value={p.subcategory} onChange={(e) => set('subcategory', e.target.value)} disabled={!cat}>
                  <option value="">Select…</option>{cat?.subcategories.map((s) => <option key={s.name}>{s.name}</option>)}
                </select>{err('subcategory')}</label>
              <label className="field"><span>Part ID (SKU) *</span>
                <div className="input-group">
                  <input className="mono" value={p.sku} onChange={(e) => { setAutoSku(false); set('sku', e.target.value.toUpperCase()); }} placeholder="AC-CAP-001" />
                  <button type="button" className={`btn sm ${autoSku ? 'primary' : ''}`} title="Auto-generate" onClick={() => { setAutoSku(true); if (p.categoryId && p.subcategory) set('sku', suggestSku(db, p.categoryId, p.subcategory)); }}><Wand2 size={14} />Auto</button>
                </div>{err('sku') ?? (dup.skuTaken ? null : <small className="hint">Format: CATEGORY-SUB-NNN, unique</small>)}</label>
              <label className="field"><span>Brand *</span>
                <select value={p.brand} onChange={(e) => set('brand', e.target.value)}>
                  <option value="">Select…</option>{db.brands.map((b) => <option key={b.id}>{b.name}</option>)}
                </select>{err('brand')}</label>
              <label className="field"><span>Model / Part reference</span><input value={p.modelRef} onChange={(e) => set('modelRef', e.target.value)} placeholder="e.g. 450 VAC" /></label>
              <label className="field"><span>Status</span>
                <select value={p.status} onChange={(e) => set('status', e.target.value as Product['status'])}><option value="active">Active (visible in catalogue)</option><option value="draft">Draft (hidden)</option><option value="archived">Archived</option></select></label>
              <label className="field span2"><span>Description</span><textarea rows={3} value={p.description} onChange={(e) => set('description', e.target.value)} placeholder="Short description shown in catalogue" /></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>2 · Specifications</h3></div>
            <div className="form-grid three">
              <label className="field"><span>Capacity / rating</span><input value={p.capacity} onChange={(e) => set('capacity', e.target.value)} placeholder="45 + 5 µF" /></label>
              <label className="field"><span>Dimensions / size</span><input value={p.dimensions} onChange={(e) => set('dimensions', e.target.value)} placeholder="65 × 120 mm" /></label>
              <label className="field"><span>Weight / net content</span><input value={p.weight} onChange={(e) => set('weight', e.target.value)} placeholder="0.28 kg" /></label>
              <label className="field"><span>Colour</span><input value={p.colour} onChange={(e) => set('colour', e.target.value)} /></label>
              <label className="field"><span>Pack / unit</span><input value={p.packUnit} onChange={(e) => set('packUnit', e.target.value)} /></label>
              <label className="field"><span>HSN code</span><input value={p.hsn} onChange={(e) => set('hsn', e.target.value)} /></label>
              <label className="field span3"><span>Suitable for / compatibility</span><input value={p.suitableFor} onChange={(e) => set('suitableFor', e.target.value)} placeholder="Appliances or models this part fits" /></label>
              <label className="field span3"><span>Search tags</span>
                <div className="tags-input">
                  {p.tags.map((t) => <span key={t} className="chip">{t}<button onClick={() => set('tags', p.tags.filter((x) => x !== t))}>×</button></span>)}
                  <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="Type & press Enter (e.g. कैपेसिटर)"
                    onKeyDown={(e) => { if (e.key === 'Enter' && tagInput.trim()) { e.preventDefault(); set('tags', [...new Set([...p.tags, tagInput.trim()])]); setTagInput(''); } }} />
                </div></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>3 · Photos</h3><span className="tiny muted">JPG/PNG · auto-compressed · first photo is the cover</span></div>
            <div className="dropzone" onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
              <Upload size={22} /><b>Click or drag photos here</b><small>Front, side, back, dimensions, nameplate…</small>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {p.images.length > 0 && (
              <div className="img-list">
                {p.images.map((im, i) => (
                  <div key={im.id} className={`img-item ${i === 0 ? 'cover' : ''}`}>
                    <img src={im.src} alt={im.label} />
                    {i === 0 && <span className="cover-tag">Cover</span>}
                    <select value={im.label} onChange={(e) => set('images', p.images.map((x) => (x.id === im.id ? { ...x, label: e.target.value } : x)))}>
                      {VIEWS.map((v) => <option key={v}>{v}</option>)}
                    </select>
                    <div className="img-act">
                      {i > 0 && <button className="icon-btn" title="Make cover" onClick={() => set('images', [im, ...p.images.filter((x) => x.id !== im.id)])}><Star size={14} /></button>}
                      <button className="icon-btn danger" title="Remove" onClick={() => set('images', p.images.filter((x) => x.id !== im.id))}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {p.images.length === 0 && <p className="tiny muted" style={{ marginBottom: 0 }}><ImagePlus size={13} style={{ verticalAlign: -2 }} /> No photos yet — a schematic placeholder will be shown in the catalogue.</p>}
          </section>

          <section className="card">
            <div className="card-head"><h3>4 · Inventory &amp; pricing</h3></div>
            <div className="form-grid three">
              <label className="field"><span>{isNew ? 'Opening stock' : 'Current stock'}</span>
                <input type="number" min={0} value={p.stockQty} disabled={!isNew} onChange={(e) => set('stockQty', Math.max(0, +e.target.value))} />
                {!isNew && <small className="hint">Use “Stock in/out” to change — keeps the ledger accurate</small>}</label>
              <label className="field"><span>Unit</span><select value={p.unit} onChange={(e) => set('unit', e.target.value)}>{['pcs', 'set', 'pack', 'coil', 'length', 'kg', 'cyl', 'can', 'box'].map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className="field"><span>Reorder level</span><input type="number" min={0} value={p.reorderLevel} onChange={(e) => set('reorderLevel', Math.max(0, +e.target.value))} /></label>
              <label className="field"><span>Storage location (Rack / Bin)</span><input className="mono" value={p.location} onChange={(e) => set('location', e.target.value.toUpperCase())} placeholder="A1-R2-B03" /></label>
              <label className="field"><span>Cost price (₹)</span><input type="number" min={0} value={p.costPrice ?? ''} onChange={(e) => set('costPrice', e.target.value === '' ? null : +e.target.value)} /></label>
              <label className="field"><span>Selling price (₹)</span><input type="number" min={0} value={p.sellingPrice ?? ''} disabled={p.priceOnRequest} onChange={(e) => set('sellingPrice', e.target.value === '' ? null : +e.target.value)} /></label>
              <label className="check span3"><input type="checkbox" checked={p.priceOnRequest} onChange={(e) => set('priceOnRequest', e.target.checked)} /> Price on request (hide price, customer must enquire)</label>
            </div>
            {p.costPrice != null && p.sellingPrice != null && !p.priceOnRequest && p.sellingPrice > 0 && (
              <p className="tiny muted">Margin: <b>{inr(p.sellingPrice - p.costPrice)}</b> ({Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100)}%)</p>
            )}
          </section>
        </div>

        <aside className="form-side">
          <section className="card preview">
            <div className="card-head"><h3>Catalogue preview</h3></div>
            <PartImage product={p} category={cat} index={Math.min(activeImg, Math.max(0, p.images.length - 1))} className="pv-img" />
            {p.images.length > 1 && <div className="pv-thumbs">{p.images.map((im, i) => <img key={im.id} src={im.src} className={i === activeImg ? 'on' : ''} onClick={() => setActiveImg(i)} alt={im.label} />)}</div>}
            <small className="mono muted">{p.brand || 'Brand'} · {p.sku || 'PART-ID'}</small>
            <h4>{p.name || 'Item name'}</h4>
            <dl className="kv">
              <dt>Category</dt><dd>{cat?.name ?? '—'} / {p.subcategory || '—'}</dd>
              <dt>Model / Ref</dt><dd>{p.modelRef || '—'}</dd>
              <dt>Capacity</dt><dd>{p.capacity || '—'}</dd>
              <dt>Size</dt><dd>{p.dimensions || '—'}</dd>
              <dt>Stock</dt><dd><StockBadge p={p} /></dd>
              <dt>Price</dt><dd>{p.priceOnRequest ? 'Price on request' : inr(p.sellingPrice)}</dd>
            </dl>
          </section>

          {!isNew && (
            <section className="card">
              <div className="card-head"><h3>Stock history</h3><Link className="link tiny" to={`/admin/stock?sku=${p.sku}`}>Full ledger</Link></div>
              <ul className="mini-ledger">
                {movements.map((m) => (
                  <li key={m.id}><span className={`mv ${m.qty >= 0 ? 'in' : 'out'}`}>{m.qty >= 0 ? '+' : ''}{m.qty}</span>
                    <div><b>{m.reason}</b><small>{m.reference || '—'} · {fmtDate(m.at)}</small></div><em>{m.balance}</em></li>
                ))}
                {movements.length === 0 && <li className="muted">No movements yet</li>}
              </ul>
            </section>
          )}
        </aside>
      </div>
      <StockModal product={stockOpen ? existing ?? null : null} onClose={() => setStockOpen(false)} />
    </div>
  );
}
