import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, Wand2, Upload, Trash2, Star, AlertTriangle, ImagePlus, ArrowLeftRight, Share2, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { useDB, api, suggestSku, findDuplicates, categoryOf, uid, fieldsFor, specList, can, useStaff } from '../data/store';
import { ShareModal, type SharePreset } from './ShareModal';
import type { FieldDef } from '../data/types';
import type { Product, ProductImage } from '../data/types';
import { servedUrl } from '../data/supabase';
import { useToast, compressImage, StockBadge, fmtDate, inr } from '../components/ui';
import { PartImage } from '../components/PartImage';
import { Spin360Editor } from './Spin360Editor';
import { StockModal } from './Products';
import { PickOrAdd } from './PickOrAdd';
import { COLORS } from './Categories';

const blank = (): Product => ({
  id: uid('prd'), sku: '', name: '', categoryId: '', subcategory: '', brand: '', modelRef: '', description: '',
  specs: {}, customSpecs: [], hsn: '',
  stockQty: 0, reorderLevel: 5, unit: 'pcs', location: '', costPrice: null, sellingPrice: null, priceOnRequest: false,
  images: [], tags: [], status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
});

const VIEWS = ['Front', 'Side', 'Back', 'Dimensions', 'Label / Nameplate', 'Other'];

/** Short letters for the Part ID, taken from the name and not used yet: "Fan Motor" → FAN, then FAA, FAB… */
function freeCode(name: string, len: number, used: string[]): string {
  const base = (name.toUpperCase().replace(/[^A-Z]/g, '') + 'XXX').slice(0, len);
  if (!used.includes(base)) return base;
  for (let i = 0; i < 26 * 26; i++) {
    const code = base.slice(0, len === 2 ? 1 : 2) + (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
    if (!used.includes(code)) return code;
  }
  return base;
}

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
  const [newBrand, setNewBrand] = useState<string | null>(null); // null = the box is closed
  const fileRef = useRef<HTMLInputElement>(null);
  const staff = useStaff();
  const [share, setShare] = useState<SharePreset | null>(null);
  const canCost = can('products.cost', staff);
  const canEdit = can('products.edit', staff);

  useEffect(() => { if (existing) setP(existing); }, [id]); // eslint-disable-line
  // keep stock in sync after stock movement
  useEffect(() => { if (existing) setP((x) => ({ ...x, stockQty: existing.stockQty })); }, [existing?.stockQty]); // eslint-disable-line

  const cat = categoryOf(db, p.categoryId);
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (autoSku && p.categoryId && p.subcategory) setP((x) => ({ ...x, sku: suggestSku(db, x.categoryId, x.subcategory) }));
  }, [autoSku, p.categoryId, p.subcategory, cat?.subcategories.some((s) => s.name === p.subcategory)]); // eslint-disable-line

  const dup = useMemo(() => findDuplicates(db, p), [db, p.sku, p.name, p.brand, p.modelRef]); // eslint-disable-line
  const errors: Record<string, string> = {};
  if (!p.name.trim()) errors.name = 'Item name is required';
  if (!p.categoryId) errors.categoryId = 'Select a category';
  if (!p.subcategory) errors.subcategory = 'Select a sub-category';
  if (!p.sku.trim()) errors.sku = 'Part ID is required';
  else if (dup.skuTaken) errors.sku = `Part ID already used by "${dup.skuTaken.name}"`;
  if (!p.brand) errors.brand = 'Select a brand';
  const fields = fieldsFor(db, p.categoryId, p.subcategory);
  fields.filter((f) => f.required && !p.specs[f.key]?.trim()).forEach((f) => { errors[`spec_${f.key}`] = `${f.label} is required`; });
  const setSpec = (k: string, v: string) => setP((x) => ({ ...x, specs: { ...x.specs, [k]: v } }));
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

  // A category or sub-category that does not exist yet is created right here; its spec fields can be added later in Categories & Fields.
  const canCategory = can('categories.manage', staff);
  const pickCategory = (name: string) => {
    const known = db.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    const c = known ?? {
      id: uid('cat'), name, prefix: freeCode(name, 2, db.categories.map((x) => x.prefix)), color: COLORS[db.categories.length % COLORS.length], description: '',
      fields: [], subcategories: [], active: true, createdAt: new Date().toISOString(),
    };
    if (name && !known) { api.saveCategory(c); toast(`Category “${name}” added`); }
    setP((x) => ({ ...x, categoryId: name ? c.id : '', subcategory: '' }));
  };
  const pickSub = (name: string) => {
    if (name && cat && !cat.subcategories.some((s) => s.name === name)) {
      api.saveCategory({ ...cat, subcategories: [...cat.subcategories, { name, code: freeCode(name, 3, cat.subcategories.map((s) => s.code)), shape: 'box', fields: [] }] });
      toast(`Sub-category “${name}” added to ${cat.name}`);
    }
    set('subcategory', name);
  };

  const canBrand = can('brands.manage', staff);
  const addBrand = async () => {
    const n = newBrand?.trim();
    if (!n) return;
    const same = db.brands.find((b) => b.name.toLowerCase() === n.toLowerCase());
    set('brand', same?.name ?? n);
    setNewBrand(null);
    if (same) { toast(`Brand “${same.name}” already exists, selected it`); return; }
    await api.addBrand(n);
    toast(`Brand “${n}” added`);
  };

  const save = async (status?: Product['status']) => {
    setTouched(true);
    if (!valid) {
      toast('Not saved. Some details are missing.', 'warn');
      setTimeout(() => document.querySelector('.form-main .err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setSaving(true);
    let rec: Product;
    try { rec = await api.saveProduct({ ...p, sku: p.sku.trim().toUpperCase(), status: status ?? p.status }); }
    catch { toast('Not saved on the server. Your details are still here, please press Save again.', 'warn'); return; }
    finally { setSaving(false); }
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
          {!isNew && can('shares.manage', staff) && <button className="btn" onClick={() => setShare({ scope: 'product', refIds: [existing!.id], label: `${existing!.name} (${existing!.sku})` })}><Share2 size={15} />Share</button>}
          {!isNew && can('stock.post', staff) && <button className="btn" onClick={() => setStockOpen(true)}><ArrowLeftRight size={15} />Stock in/out</button>}
          {isNew && <button className="btn" onClick={() => save('draft')} disabled={saving}>Save as draft</button>}
          <button className="btn primary" onClick={() => save()} disabled={saving || !canEdit}><Save size={15} />{saving ? 'Saving…' : 'Save item'}</button>
        </div>
      </div>

      {touched && !valid && (
        <div className="alert err" role="alert"><AlertTriangle size={16} /><span><b>Not saved yet.</b> {Object.values(errors).join(' · ')}</span></div>
      )}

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
              <PickOrAdd label="Category *" value={cat?.name ?? ''} options={db.categories.filter((c) => c.active || c.id === p.categoryId).map((c) => c.name)}
                canAdd={canCategory} onChange={pickCategory} error={err('categoryId')} />
              <PickOrAdd key={p.categoryId} label="Sub-category *" value={p.subcategory} options={cat?.subcategories.map((s) => s.name) ?? []}
                canAdd={canCategory} disabled={!cat} onChange={pickSub} error={err('subcategory')} />
              <label className="field"><span>Part ID (SKU) *</span>
                <div className="input-group">
                  <input className="mono" value={p.sku} onChange={(e) => { setAutoSku(false); set('sku', e.target.value.toUpperCase()); }} placeholder="AC-CAP-001" />
                  <button type="button" className={`btn sm ${autoSku ? 'primary' : ''}`} title="Auto-generate" onClick={() => { setAutoSku(true); if (p.categoryId && p.subcategory) set('sku', suggestSku(db, p.categoryId, p.subcategory)); }}><Wand2 size={14} />Auto</button>
                </div>{err('sku') ?? (dup.skuTaken ? null : <small className="hint">Format: CATEGORY-SUB-NNN, unique</small>)}</label>
              <div className="field"><span>Brand *</span>
                {newBrand === null ? (
                  <div className="input-group">
                    <select aria-label="Brand" value={p.brand} onChange={(e) => set('brand', e.target.value)}>
                      <option value="">Select…</option>{db.brands.map((b) => <option key={b.id}>{b.name}</option>)}
                    </select>
                    {canBrand && <button type="button" className="btn sm" onClick={() => setNewBrand('')}><Plus size={14} />New brand</button>}
                  </div>
                ) : (
                  <div className="input-group">
                    <input autoFocus aria-label="New brand name" value={newBrand} placeholder="Brand name" onChange={(e) => setNewBrand(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addBrand(); } if (e.key === 'Escape') setNewBrand(null); }} />
                    <button type="button" className="btn sm primary" disabled={!newBrand.trim()} onClick={addBrand}>Add</button>
                    <button type="button" className="btn sm" onClick={() => setNewBrand(null)}>Cancel</button>
                  </div>
                )}{err('brand')}</div>
              <label className="field"><span>Model / Part reference</span><input value={p.modelRef} onChange={(e) => set('modelRef', e.target.value)} placeholder="e.g. 450 VAC" /></label>
              <label className="field"><span>Status</span>
                <select value={p.status} onChange={(e) => set('status', e.target.value as Product['status'])}><option value="active">Active (visible in catalogue)</option><option value="draft">Draft (hidden)</option><option value="archived">Archived</option></select></label>
              <label className="field span2"><span>Description (website shows first 2 lines, then “more”)</span><textarea rows={6} value={p.description} onChange={(e) => set('description', e.target.value)} placeholder="Write anything: features, compatibility, installation tips… Use new lines and • bullets." /></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>2 · Specifications</h3><span className="tiny muted">Fields come from <Link className="link" to="/admin/categories">Categories &amp; Fields</Link></span></div>
            {!cat && <p className="muted tiny">Select a category and part type to see its fields.</p>}
            <div className="form-grid three">
              {fields.map((fd) => <SpecInput key={fd.key} fd={fd} value={p.specs[fd.key] ?? ''} onChange={(v) => setSpec(fd.key, v)} err={err(`spec_${fd.key}`)} />)}
              <label className="field"><span>HSN code</span><input value={p.hsn} onChange={(e) => set('hsn', e.target.value)} /></label>
            </div>
            <h4 className="sub-h">Extra fields for this item only</h4>
            <div className="custom-specs">
              {p.customSpecs.map((cs, i) => (
                <div key={i} className="cs-row">
                  <input value={cs.label} placeholder="Field name (e.g. Warranty)" onChange={(e) => set('customSpecs', p.customSpecs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input value={cs.value} placeholder="Value" onChange={(e) => set('customSpecs', p.customSpecs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                  <button className="icon-btn danger" onClick={() => set('customSpecs', p.customSpecs.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </div>
              ))}
              <button className="btn sm" onClick={() => set('customSpecs', [...p.customSpecs, { label: '', value: '' }])}><Plus size={14} />Add extra field</button>
            </div>
            <div className="form-grid three" style={{ marginTop: 14 }}>
              <label className="field span3"><span>Search tags</span>
                <div className="tags-input">
                  {p.tags.map((t) => <span key={t} className="chip">{t}<button onClick={() => set('tags', p.tags.filter((x) => x !== t))}>×</button></span>)}
                  <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="Type & press Enter (e.g. कैपेसिटर)"
                    onKeyDown={(e) => { if (e.key === 'Enter' && tagInput.trim()) { e.preventDefault(); set('tags', [...new Set([...p.tags, tagInput.trim()])]); setTagInput(''); } }} />
                </div></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>3 · Photos</h3><span className="tiny muted">Shown as a swipe gallery in this order · first = cover</span></div>
            <div className="dropzone" onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
              <Upload size={22} /><b>Click or drag photos here</b><small>Front, side, back, dimensions, nameplate…</small>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {p.images.length > 0 && (
              <div className="img-list">
                {p.images.map((im, i) => (
                  <div key={im.id} className={`img-item ${i === 0 ? 'cover' : ''}`}>
                    <img src={servedUrl(im.src)} alt={im.label} />
                    {i === 0 && <span className="cover-tag">Cover</span>}
                    <select value={im.label} onChange={(e) => set('images', p.images.map((x) => (x.id === im.id ? { ...x, label: e.target.value } : x)))}>
                      {VIEWS.map((v) => <option key={v}>{v}</option>)}
                    </select>
                    <div className="img-act">
                      {i > 0 && <button className="icon-btn" title="Move earlier" onClick={() => { const n = [...p.images]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set('images', n); }}><ArrowUp size={14} /></button>}
                      {i < p.images.length - 1 && <button className="icon-btn" title="Move later" onClick={() => { const n = [...p.images]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; set('images', n); }}><ArrowDown size={14} /></button>}
                      {i > 0 && <button className="icon-btn" title="Make cover" onClick={() => set('images', [im, ...p.images.filter((x) => x.id !== im.id)])}><Star size={14} /></button>}
                      {!isNew && can('shares.manage', staff) && <button className="icon-btn" title="Share this photo" onClick={() => setShare({ scope: 'photo', refIds: [p.id], photoId: im.id, label: `${p.name} – ${im.label} photo` })}><Share2 size={14} /></button>}
                      <button className="icon-btn danger" title="Remove" onClick={() => set('images', p.images.filter((x) => x.id !== im.id))}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {p.images.length === 0 && <p className="tiny muted" style={{ marginBottom: 0 }}><ImagePlus size={13} style={{ verticalAlign: -2 }} /> No photos yet — a schematic placeholder will be shown in the catalogue.</p>}
          </section>

          <Spin360Editor p={p} category={cat} canEdit={canEdit} onChange={async (spin) => {
            setP((x) => ({ ...x, spin360: spin }));
            // saved straight away for an existing item, so the photos and the item always match
            const cur = db.products.find((x) => x.id === p.id);
            if (cur) await api.saveProduct({ ...cur, spin360: spin });
          }} />

          <section className="card">
            <div className="card-head"><h3>5 · Inventory &amp; pricing</h3></div>
            <div className="form-grid three">
              <label className="field"><span>{isNew ? 'Opening stock' : 'Current stock'}</span>
                <input type="number" min={0} value={p.stockQty} disabled={!isNew} onChange={(e) => set('stockQty', Math.max(0, +e.target.value))} />
                {!isNew && <small className="hint">Use “Stock in/out” to change — keeps the ledger accurate</small>}</label>
              <label className="field"><span>Unit</span><select value={p.unit} onChange={(e) => set('unit', e.target.value)}>{['pcs', 'set', 'pack', 'coil', 'length', 'kg', 'cyl', 'can', 'box'].map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className="field"><span>Reorder level</span><input type="number" min={0} value={p.reorderLevel} onChange={(e) => set('reorderLevel', Math.max(0, +e.target.value))} /></label>
              <label className="field"><span>Storage location (Rack / Bin)</span><input className="mono" value={p.location} onChange={(e) => set('location', e.target.value.toUpperCase())} placeholder="A1-R2-B03" /></label>
              {canCost && <label className="field"><span>Cost price (₹)</span><input type="number" min={0} value={p.costPrice ?? ''} onChange={(e) => set('costPrice', e.target.value === '' ? null : +e.target.value)} /></label>}
              <label className="field"><span>Selling price (₹)</span><input type="number" min={0} value={p.sellingPrice ?? ''} disabled={p.priceOnRequest} onChange={(e) => set('sellingPrice', e.target.value === '' ? null : +e.target.value)} /></label>
              <label className="check span3"><input type="checkbox" checked={p.priceOnRequest} onChange={(e) => set('priceOnRequest', e.target.checked)} /> Price on request (hide price, customer must enquire)</label>
            </div>
            {canCost && p.costPrice != null && p.sellingPrice != null && !p.priceOnRequest && p.sellingPrice > 0 && (
              <p className="tiny muted">{p.sellingPrice < p.costPrice ? 'Loss' : 'Profit'} per {p.unit === 'pcs' ? 'piece' : p.unit}: <b>{inr(Math.abs(p.sellingPrice - p.costPrice))}</b>{p.costPrice > 0 && <> · <b>{Math.round((Math.abs(p.sellingPrice - p.costPrice) / p.costPrice) * 100)}%</b> on cost price</>} · {Math.round((Math.abs(p.sellingPrice - p.costPrice) / p.sellingPrice) * 100)}% of selling price</p>
            )}
          </section>
        </div>

        <aside className="form-side">
          <section className="card preview">
            <div className="card-head"><h3>Catalogue preview</h3></div>
            <PartImage product={p} category={cat} index={Math.min(activeImg, Math.max(0, p.images.length - 1))} className="pv-img" />
            {p.images.length > 1 && <div className="pv-thumbs">{p.images.map((im, i) => <img key={im.id} src={servedUrl(im.src)} className={i === activeImg ? 'on' : ''} onClick={() => setActiveImg(i)} alt={im.label} />)}</div>}
            <small className="mono muted">{p.brand || 'Brand'} · {p.sku || 'PART-ID'}</small>
            <h4>{p.name || 'Item name'}</h4>
            <dl className="kv">
              <dt>Category</dt><dd>{cat?.name ?? '—'} / {p.subcategory || '—'}</dd>
              <dt>Model / Ref</dt><dd>{p.modelRef || '—'}</dd>
              {specList(db, p).slice(0, 6).flatMap((x, i) => [<dt key={`l${i}`}>{x.label}</dt>, <dd key={`v${i}`}>{x.value}</dd>])}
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
      <ShareModal preset={share} onClose={() => setShare(null)} />
    </div>
  );
}

function SpecInput({ fd, value, onChange, err }: { fd: FieldDef; value: string; onChange: (v: string) => void; err: React.ReactNode }) {
  const label = <span>{fd.label}{fd.unit ? ` (${fd.unit})` : ''}{fd.required ? ' *' : ''}</span>;
  if (fd.type === 'textarea') return <label className="field span3">{label}<textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} />{err}</label>;
  if (fd.type === 'select') return <label className="field">{label}<select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Select…</option>{(fd.options ?? []).map((o) => <option key={o}>{o}</option>)}</select>{err}</label>;
  return <label className="field">{label}<input type={fd.type === 'number' ? 'number' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} />{err}</label>;
}
