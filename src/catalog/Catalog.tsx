import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Briefcase, BookOpen, PackageSearch, X } from 'lucide-react';
import { useDB, categoryOf, stockState, searchText, useCustomer, api } from '../data/store';
import type { Product } from '../data/types';
import { PartImage } from '../components/PartImage';
import { Empty } from '../components/ui';
import { useSite, waLink } from './SiteLayout';
import { ProductCard, ProductPost, visibleProducts } from './ProductPost';

export default function Catalog() {
  const db = useDB();
  const cust = useCustomer();
  const s = db.settings;
  const { q, setQ, catsOpen, setCatsOpen } = useSite();
  const [sp, setSp] = useSearchParams();
  const [cat, setCat] = useState('');
  const [sub, setSub] = useState('');
  const [brand, setBrand] = useState('');
  const [avail, setAvail] = useState('');
  const [sort, setSort] = useState('cat');

  const visible = visibleProducts(db, cust);
  const cats = db.categories.filter((c) => c.active && visible.some((p) => p.categoryId === c.id));
  const openId = sp.get('p');
  const open = openId ? visible.find((p) => p.id === openId) ?? null : null;
  const setOpen = (p: Product | null) => { const n = new URLSearchParams(sp); p ? n.set('p', p.id) : n.delete('p'); setSp(n, { replace: !p }); };
  useEffect(() => { if (cust) api.trackView(cust.id); }, [cust?.id]); // eslint-disable-line

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = visible.filter((p) => {
      if (words.some((w) => !searchText(db, p).includes(w))) return false;
      if (cat && p.categoryId !== cat) return false;
      if (sub && p.subcategory !== sub) return false;
      if (brand && p.brand !== brand) return false;
      if (avail === 'in' && stockState(p) === 'out') return false;
      return true;
    });
    const order = db.categories.map((c) => c.id);
    return out.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) :
      sort === 'new' ? +new Date(b.createdAt) - +new Date(a.createdAt) :
      order.indexOf(a.categoryId) - order.indexOf(b.categoryId) || a.subcategory.localeCompare(b.subcategory) || a.sku.localeCompare(b.sku));
  }, [db, visible, q, cat, sub, brand, avail, sort]);

  const groups = sort === 'cat'
    ? cats.map((c) => ({ key: c.id, title: c.name, color: c.color, items: filtered.filter((p) => p.categoryId === c.id) })).filter((g) => g.items.length)
    : [{ key: 'all', title: '', color: '', items: filtered }];
  const catObj = categoryOf(db, cat);
  const pickCat = (id: string) => { setCat(id); setSub(''); setCatsOpen(false); setTimeout(() => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' }), 50); };
  const reset = () => { setQ(''); setCat(''); setSub(''); setBrand(''); setAvail(''); };
  const sample = (cid: string) => visible.find((p) => p.categoryId === cid && p.images.length) ?? visible.find((p) => p.categoryId === cid);

  return (
    <div className="home">
      <section className="hero-card">
        <div className="hero-txt">
          <small className="eyebrow light">HVAC · APPLIANCE SPARE PARTS · CHENNAI</small>
          <h1>Find the right<br />spare part.</h1>
          <p>HVAC &amp; appliance spare parts in Chennai. Retail, wholesale and technical enquiries.</p>
          <button className="btn white" onClick={() => document.getElementById('cats')?.scrollIntoView({ behavior: 'smooth' })}>Explore spare parts <ArrowRight size={16} /></button>
        </div>
        <div className="hero-art">{visible[4] && <PartImage product={visible[4]} category={categoryOf(db, visible[4].categoryId)} />}</div>
      </section>

      <section className="panel" id="cats">
        <small className="eyebrow">PRODUCT RANGE</small>
        <h2>Explore by category</h2>
        <div className="cat-tiles">
          {cats.map((c) => {
            const sp1 = sample(c.id);
            return (
              <button key={c.id} className={`cat-tile ${cat === c.id ? 'on' : ''}`} onClick={() => pickCat(c.id)}>
                <div className="ct-img">{sp1 && <PartImage product={sp1} category={c} />}</div>
                <b>{c.name}</b><small>{visible.filter((p) => p.categoryId === c.id).length} parts</small>
              </button>
            );
          })}
        </div>
        <div className="row gap quick">
          <a className="btn outline" href={waLink(s.whatsapp, 'Hello Pushpak, I have a wholesale enquiry.')} target="_blank" rel="noreferrer"><Briefcase size={17} />Wholesale enquiries</a>
          <Link className="btn outline" to="/guides"><BookOpen size={17} />Buying guides</Link>
        </div>
      </section>

      <section className="panel" id="browse">
        <small className="eyebrow">DIGITAL SPARE-PARTS CATALOGUE</small>
        <h2>Browse spare parts</h2>
        <p className="muted">{filtered.length} parts{catObj ? ` in ${catObj.name}` : ''}{q ? ` matching “${q}”` : ''}. Confirm compatibility with your old part before ordering.</p>

        <div className="chip-row">
          <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => { setCat(''); setSub(''); }}>All parts</button>
          {cats.map((c) => <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => { setCat(c.id); setSub(''); }}>{c.name}</button>)}
        </div>
        {catObj && (
          <div className="chip-row sub">
            {catObj.subcategories.filter((sc) => visible.some((p) => p.categoryId === catObj.id && p.subcategory === sc.name)).map((sc) => (
              <button key={sc.name} className={`chip sm ${sub === sc.name ? 'on' : ''}`} onClick={() => setSub(sub === sc.name ? '' : sc.name)}>{sc.name}</button>
            ))}
          </div>
        )}
        <div className="filters">
          <select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{[...new Set(visible.map((p) => p.brand))].sort().map((b) => <option key={b}>{b}</option>)}</select>
          {s.showStockInCatalogue && <select value={avail} onChange={(e) => setAvail(e.target.value)}><option value="">Any availability</option><option value="in">In stock only</option></select>}
          <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="cat">By category</option><option value="name">Name A–Z</option><option value="new">Newest</option></select>
          {(q || cat || brand || avail) && <button className="btn sm" onClick={reset}><X size={14} />Clear</button>}
        </div>

        {filtered.length === 0 && <Empty icon={<PackageSearch size={40} />} title="No parts found" text="Try another word, or WhatsApp us a photo of the old part." action={<button className="btn" onClick={reset}>Clear filters</button>} />}
        {groups.map((g) => (
          <div key={g.key} className="group">
            {g.title && <h3 className="group-h"><i style={{ background: g.color }} />{g.title}<small>{g.items.length}</small></h3>}
            <div className="p-grid">{g.items.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
          </div>
        ))}
      </section>

      {open && <ProductPost p={open} onClose={() => setOpen(null)} onOpen={(p) => setOpen(p)} />}

      {catsOpen && (
        <div className="overlay sheet-ov" onMouseDown={() => setCatsOpen(false)}>
          <div className="sheet" onMouseDown={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <h3>Categories</h3>
            <div className="cat-tiles">
              {cats.map((c) => { const sp1 = sample(c.id); return (
                <button key={c.id} className="cat-tile" onClick={() => pickCat(c.id)}><div className="ct-img">{sp1 && <PartImage product={sp1} category={c} />}</div><b>{c.name}</b><small>{visible.filter((p) => p.categoryId === c.id).length} parts</small></button>
              ); })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
