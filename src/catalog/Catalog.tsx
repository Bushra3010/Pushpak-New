import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ClipboardList, Plus, Minus, Trash2, LayoutGrid, List, X, CheckCircle2, MessageCircle, PackageSearch, ChevronRight, LogIn } from 'lucide-react';
import { useDB, api, stockState, categoryOf } from '../data/store';
import type { CustomerType, Product, EnquiryItem, Enquiry } from '../data/types';
import { PartImage } from '../components/PartImage';
import { Modal, Drawer, Empty, inr } from '../components/ui';

const LIST_KEY = 'pushpak-enquiry-list';
type Line = { productId: string; qty: number };

export default function Catalog() {
  const db = useDB();
  const s = db.settings;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sub, setSub] = useState('');
  const [brand, setBrand] = useState('');
  const [avail, setAvail] = useState('');
  const [sort, setSort] = useState('cat');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [open, setOpen] = useState<Product | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]'));
  useEffect(() => localStorage.setItem(LIST_KEY, JSON.stringify(lines)), [lines]);

  const visible = db.products.filter((p) => p.status === 'active' && categoryOf(db, p.categoryId)?.active);
  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = visible.filter((p) => {
      const c = categoryOf(db, p.categoryId);
      const hay = [p.sku, p.name, p.brand, p.modelRef, p.subcategory, c?.name, p.capacity, p.dimensions, p.suitableFor, p.description, ...p.tags].join(' ').toLowerCase();
      if (words.some((w) => !hay.includes(w))) return false;
      if (cat && p.categoryId !== cat) return false;
      if (sub && p.subcategory !== sub) return false;
      if (brand && p.brand !== brand) return false;
      if (avail === 'in' && stockState(p) === 'out') return false;
      return true;
    });
    const order = db.categories.map((c) => c.id);
    return out.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) :
      sort === 'stock' ? b.stockQty - a.stockQty :
      sort === 'new' ? +new Date(b.createdAt) - +new Date(a.createdAt) :
      order.indexOf(a.categoryId) - order.indexOf(b.categoryId) || a.subcategory.localeCompare(b.subcategory) || a.sku.localeCompare(b.sku));
  }, [db, visible, q, cat, sub, brand, avail, sort]);

  const groups = useMemo(() => {
    if (sort !== 'cat') return [{ key: 'all', title: '', items: filtered }];
    return db.categories.map((c) => ({ key: c.id, title: c.name, color: c.color, items: filtered.filter((p) => p.categoryId === c.id) })).filter((g) => g.items.length);
  }, [filtered, sort, db.categories]);

  const add = (p: Product, qty = 1) => setLines((l) => l.some((x) => x.productId === p.id) ? l.map((x) => (x.productId === p.id ? { ...x, qty: x.qty + qty } : x)) : [...l, { productId: p.id, qty }]);
  const inList = (id: string) => lines.find((l) => l.productId === id)?.qty ?? 0;
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const catObj = categoryOf(db, cat);
  const reset = () => { setQ(''); setCat(''); setSub(''); setBrand(''); setAvail(''); };

  return (
    <div className="cat-app">
      <header className="cat-head">
        <Link to="/" className="brandmark"><span className="logo-sq">P</span><div><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div></Link>
        <div className="cat-search"><Search size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, Part ID, category, brand, model, size…" />{q && <button onClick={() => setQ('')}><X size={15} /></button>}</div>
        <button className="btn primary" onClick={() => setListOpen(true)}><ClipboardList size={16} />Enquiry list <em className="cnt">{count}</em></button>
        <Link to="/admin" className="btn ghost light" title="Staff login"><LogIn size={16} /></Link>
      </header>

      <section className="hero">
        <div>
          <small>{s.tagline.toUpperCase()}</small>
          <h1>Every part, every detail.<br />One smart catalogue.</h1>
          <p>Browse appliance &amp; HVAC spares, check live availability and specifications, and send your requirement list — from one replacement to a wholesale order.</p>
        </div>
        <div className="hero-stats">
          <div><b>{visible.length}</b><small>Parts listed</small></div>
          <div><b>{db.categories.filter((c) => c.active).length}</b><small>Categories</small></div>
          <div><b>{visible.filter((p) => stockState(p) !== 'out').length}</b><small>In stock now</small></div>
          <div><b>2001</b><small>Serving since</small></div>
        </div>
      </section>

      <div className="cat-body">
        <aside className="cat-side">
          <h5>Browse categories</h5>
          <button className={`cat-link ${!cat ? 'on' : ''}`} onClick={() => { setCat(''); setSub(''); }}>All parts <em>{visible.length}</em></button>
          {db.categories.filter((c) => c.active).map((c) => {
            const n = visible.filter((p) => p.categoryId === c.id).length;
            return (
              <div key={c.id}>
                <button className={`cat-link ${cat === c.id ? 'on' : ''}`} onClick={() => { setCat(c.id); setSub(''); }}>
                  <i style={{ background: c.color }} />{c.name}<em>{n}</em>
                </button>
                {cat === c.id && c.subcategories.map((sc) => (
                  <button key={sc.name} className={`cat-link sub ${sub === sc.name ? 'on' : ''}`} onClick={() => setSub(sub === sc.name ? '' : sc.name)}>
                    {sc.name}<em>{visible.filter((p) => p.categoryId === c.id && p.subcategory === sc.name).length}</em>
                  </button>
                ))}
              </div>
            );
          })}
          <div className="side-contact">
            <b>Need help finding a part?</b>
            <p>Send us the old part photo or appliance model on WhatsApp.</p>
            <a className="btn wa block" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp us</a>
            <small className="muted">{s.address} · {s.phone}</small>
          </div>
        </aside>

        <main className="cat-main">
          <div className="crumbs light">Catalogue <ChevronRight size={13} /> <b>{catObj?.name ?? 'All parts'}</b>{sub && <><ChevronRight size={13} /><b>{sub}</b></>}</div>
          <div className="row between wrap">
            <h2 className="find">Find your part <small className="muted">{filtered.length} products</small></h2>
            <div className="row gap wrap">
              <select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{[...new Set(visible.map((p) => p.brand))].sort().map((b) => <option key={b}>{b}</option>)}</select>
              {s.showStockInCatalogue && <select value={avail} onChange={(e) => setAvail(e.target.value)}><option value="">Any availability</option><option value="in">In stock only</option></select>}
              <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="cat">Sort: By category</option><option value="name">Sort: Name A–Z</option><option value="stock">Sort: Most stock</option><option value="new">Sort: Newest</option></select>
              <div className="seg"><button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}><LayoutGrid size={15} /></button><button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={15} /></button></div>
              {(q || cat || brand || avail) && <button className="btn sm" onClick={reset}>Reset filters</button>}
            </div>
          </div>
          <div className="hint-bar">Try searching: {['WM-SUS-235', 'LG 215', 'capacitor', 'copper 1/4', 'R32 45 kg'].map((t) => <button key={t} onClick={() => setQ(t)}>{t}</button>)}</div>

          {filtered.length === 0 && <Empty icon={<PackageSearch size={40} />} title="No parts found" text="Try another keyword or clear the filters. You can also WhatsApp us a photo of the part." action={<button className="btn" onClick={reset}>Reset filters</button>} />}

          {groups.map((g) => (
            <section key={g.key} className="group">
              {g.title && <h3 className="group-h"><i style={{ background: (g as { color?: string }).color }} />{g.title}<small>{g.items.length}</small></h3>}
              <div className={view === 'grid' ? 'p-grid' : 'p-list'}>
                {g.items.map((p) => {
                  const c = categoryOf(db, p.categoryId);
                  const st = stockState(p);
                  return (
                    <article key={p.id} className="p-card" onClick={() => setOpen(p)}>
                      <div className="p-media">
                        <PartImage product={p} category={c} />
                        <span className="p-sub">{p.subcategory}</span>
                        {s.showStockInCatalogue && <span className={`p-avail ${st}`}>{st === 'out' ? 'Out of stock' : st === 'low' ? 'Limited stock' : 'In stock'}</span>}
                        {p.images.length > 1 && <span className="p-photos">{p.images.length} photos</span>}
                      </div>
                      <div className="p-body">
                        <small className="mono muted">{p.brand} · {p.sku}</small>
                        <h4>{p.name}</h4>
                        <dl>
                          <dt>Model / Ref</dt><dd>{p.modelRef || '—'}</dd>
                          <dt>Rating</dt><dd>{p.capacity || '—'}</dd>
                          <dt>Size</dt><dd>{p.dimensions || '—'}</dd>
                        </dl>
                        <div className="p-foot">
                          <span className="price">{s.showPricesInCatalogue && !p.priceOnRequest && p.sellingPrice ? inr(p.sellingPrice) : 'Price on request'}</span>
                          <div className="row gap" onClick={(e) => e.stopPropagation()}>
                            <button className="btn sm" onClick={() => setOpen(p)}>View details</button>
                            <button className={`btn sm ${inList(p.id) ? 'added' : 'primary'}`} onClick={() => add(p)}>{inList(p.id) ? `✓ In list (${inList(p.id)})` : '＋ Add to list'}</button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="disclaimer">Demo catalogue. Images marked as schematic are placeholders until real product photos are uploaded from the admin panel. Final compatibility must be verified against the original part and appliance model.</p>
        </main>
      </div>

      {open && <DetailModal p={open} onClose={() => setOpen(null)} onAdd={(qty) => { add(open, qty); setOpen(null); setListOpen(true); }} />}
      <EnquiryDrawer open={listOpen} onClose={() => setListOpen(false)} lines={lines} setLines={setLines} />
    </div>
  );
}

function DetailModal({ p, onClose, onAdd }: { p: Product; onClose: () => void; onAdd: (qty: number) => void }) {
  const db = useDB();
  const c = categoryOf(db, p.categoryId);
  const views = p.images.length ? p.images.map((im) => im.label) : ['Front', 'Side', 'Back', 'Dimensions'];
  const [i, setI] = useState(0);
  const [qty, setQty] = useState(1);
  const st = stockState(p);
  const specs: [string, string][] = [
    ['Model / Part reference', p.modelRef], ['Brand', p.brand], ['Capacity / rating', p.capacity], ['Dimensions / size', p.dimensions],
    ['Weight / net content', p.weight], ['Colour', p.colour], ['Suitable for', p.suitableFor], ['Pack / unit', p.packUnit],
  ];
  const related = db.products.filter((x) => x.id !== p.id && x.status === 'active' && x.categoryId === p.categoryId).slice(0, 4);
  return (
    <Modal open onClose={onClose} width={980} title={<span className="crumbs light">{c?.name} <ChevronRight size={13} /> {p.subcategory}</span>}>
      <div className="uid-bar">UNIQUE PART ID: <b className="mono">{p.sku}</b> · Reference: {p.modelRef || '—'}</div>
      <div className="detail">
        <div>
          <div className="gallery">
            <PartImage product={p} category={c} index={p.images.length ? i : 0} view={views[i]} className="g-main" />
            {!p.images.length && <span className="g-note">Schematic preview · {views[i]}</span>}
          </div>
          <div className="g-tabs">
            {views.map((v, j) => p.images.length
              ? <button key={j} className={`g-thumb ${i === j ? 'on' : ''}`} onClick={() => setI(j)}><img src={p.images[j].src} alt={v} /><small>{v}</small></button>
              : <button key={j} className={`btn sm ${i === j ? 'primary' : ''}`} onClick={() => setI(j)}>{v}</button>)}
          </div>
        </div>
        <div>
          <small className="mono accent">{p.brand} · {p.sku}</small>
          <h2 className="d-title">{p.name}</h2>
          <p className="muted">{p.description}</p>
          <table className="spec">
            <tbody>{specs.filter(([, v]) => v).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody>
          </table>
          {db.settings.showStockInCatalogue && <div className={`avail-line ${st}`}><i />{st === 'out' ? 'Currently out of stock — enquire for availability' : st === 'low' ? 'Limited stock available' : 'In stock · ready to dispatch'}</div>}
          <p className="price-line">{db.settings.showPricesInCatalogue && !p.priceOnRequest && p.sellingPrice ? <><b>{inr(p.sellingPrice)}</b> <small className="muted">incl. GST · per {p.unit}</small></> : <><b>Price on request</b> · <span className="muted">Quote after list review</span></>}</p>
          <div className="row gap">
            <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></button><input type="number" value={qty} min={1} onChange={(e) => setQty(Math.max(1, +e.target.value))} /><button onClick={() => setQty(qty + 1)}><Plus size={14} /></button></div>
            <button className="btn primary" onClick={() => onAdd(qty)}>Add to enquiry list</button>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <>
          <h4 className="sub-h">More in {c?.name}</h4>
          <div className="related">{related.map((r) => <div key={r.id} className="rel"><PartImage product={r} category={c} className="thumb lg" /><div><small className="mono muted">{r.sku}</small><b>{r.name}</b></div></div>)}</div>
        </>
      )}
    </Modal>
  );
}

function EnquiryDrawer({ open, onClose, lines, setLines }: { open: boolean; onClose: () => void; lines: Line[]; setLines: (f: (l: Line[]) => Line[]) => void }) {
  const db = useDB();
  const [form, setForm] = useState({ customerName: '', phone: '', city: '', customerType: 'Consumer' as CustomerType, note: '' });
  const [done, setDone] = useState<Enquiry | null>(null);
  const [touched, setTouched] = useState(false);
  const items = lines.map((l) => ({ l, p: db.products.find((p) => p.id === l.productId) })).filter((x) => x.p) as { l: Line; p: Product }[];
  const phoneOk = form.phone.replace(/\D/g, '').length >= 10;
  const ok = form.customerName.trim() && phoneOk && items.length > 0;

  const submit = async () => {
    setTouched(true);
    if (!ok) return;
    const payload: EnquiryItem[] = items.map(({ l, p }) => ({ productId: p.id, sku: p.sku, name: p.name, qty: l.qty }));
    const e = await api.createEnquiry({ ...form, items: payload });
    setDone(e);
    setLines(() => []);
  };
  const waText = (e: Enquiry) => encodeURIComponent(`Enquiry ${e.number}\n${e.customerName} (${e.customerType})\n` + e.items.map((i) => `• ${i.sku} ${i.name} × ${i.qty}`).join('\n'));

  return (
    <Drawer open={open} onClose={() => { onClose(); setDone(null); }} title={done ? 'Enquiry sent' : `Your enquiry list (${items.length})`}
      footer={done ? <button className="btn block" onClick={() => { setDone(null); onClose(); }}>Continue browsing</button>
        : <button className="btn primary block" onClick={submit} disabled={items.length === 0}>Send enquiry</button>}>
      {done ? (
        <div className="done">
          <CheckCircle2 size={44} />
          <h3>Thank you, {done.customerName}!</h3>
          <p>Your enquiry <b className="mono">{done.number}</b> with {done.items.length} item(s) has been received. Our team will share a personalised quotation shortly.</p>
          <a className="btn wa" target="_blank" rel="noreferrer" href={`https://wa.me/${db.settings.whatsapp}?text=${waText(done)}`}><MessageCircle size={15} />Also send on WhatsApp</a>
        </div>
      ) : items.length === 0 ? (
        <Empty icon={<ClipboardList size={36} />} title="Your list is empty" text="Add parts from the catalogue to request a quotation." />
      ) : (
        <>
          <div className="e-lines">
            {items.map(({ l, p }) => (
              <div key={p.id} className="e-line">
                <PartImage product={p} category={categoryOf(db, p.categoryId)} className="thumb" />
                <div className="grow"><b>{p.name}</b><small className="mono muted">{p.sku}</small></div>
                <div className="qty sm">
                  <button onClick={() => setLines((ls) => ls.map((x) => (x.productId === p.id ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}><Minus size={12} /></button>
                  <input type="number" value={l.qty} min={1} onChange={(e) => setLines((ls) => ls.map((x) => (x.productId === p.id ? { ...x, qty: Math.max(1, +e.target.value) } : x)))} />
                  <button onClick={() => setLines((ls) => ls.map((x) => (x.productId === p.id ? { ...x, qty: x.qty + 1 } : x)))}><Plus size={12} /></button>
                </div>
                <button className="icon-btn danger" onClick={() => setLines((ls) => ls.filter((x) => x.productId !== p.id))}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
          <h4 className="sub-h">Your details</h4>
          <div className="form-grid">
            <label className="field span2"><span>Name / Shop name *</span><input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />{touched && !form.customerName.trim() && <em className="err">Required</em>}</label>
            <label className="field"><span>Mobile *</span><input inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />{touched && !phoneOk && <em className="err">Enter a 10-digit number</em>}</label>
            <label className="field"><span>City / Area</span><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
            <label className="field span2"><span>I am a</span>
              <select value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value as CustomerType })}>
                {(['Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer'] as CustomerType[]).map((t) => <option key={t}>{t}</option>)}
              </select></label>
            <label className="field span2"><span>Note (appliance model, urgency…)</span><textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
        </>
      )}
    </Drawer>
  );
}
