import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, SlidersHorizontal, PackageSearch, X, User, Wrench, Store, Boxes, MessageCircle } from 'lucide-react';
import { useDB, categoryOf, stockState, searchText, useCustomer, api } from '../data/store';
import type { Category, Product } from '../data/types';
import { Empty } from '../components/ui';
import { CategoryCover, CategoryIcon, categoryLabel, categoryShort } from '../components/ApplianceArt';
import type { CustomerType } from '../data/types';
import { useSite, waLink } from './SiteLayout';
import { ProductCard, ProductPost, visibleProducts } from './ProductPost';

export const BUYER_KEY = 'pushpak-browse-as';
const BUYERS: { type: CustomerType; label: string; icon: typeof User; note: string }[] = [
  { type: 'Consumer', label: 'Customer', icon: User, note: 'Single replacement parts for your home appliance.' },
  { type: 'Technician', label: 'Technician', icon: Wrench, note: 'Service parts with full specs — quick pickup for site jobs.' },
  { type: 'Reseller / Shop owner', label: 'Retailer', icon: Store, note: 'Shop stock at reseller rates — ask for a quotation.' },
  { type: 'Wholesale buyer', label: 'Wholesale buyer', icon: Boxes, note: 'Bulk quantities and best rates on your full requirement list.' },
];

/** Opens a product post from ?p= in the URL so back button closes it. */
function usePost(list: Product[]) {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('p');
  const open = id ? list.find((p) => p.id === id) ?? null : null;
  const setOpen = (p: Product | null) => { const n = new URLSearchParams(sp); p ? n.set('p', p.id) : n.delete('p'); setSp(n, { replace: !p }); };
  return [open, setOpen] as const;
}

export function CategoryTiles({ cats, counts, onPick, extra }: { cats: Category[]; counts: Record<string, number>; onPick: (c: Category) => void; extra?: React.ReactNode }) {
  return (
    <div className="shop-tiles">
      {cats.map((c) => (
        <button key={c.id} className="shop-tile" onClick={() => onPick(c)} style={{ ['--c' as string]: c.color }}>
          <div className="st-img"><CategoryCover c={c} /><span className="st-ic"><CategoryIcon c={c} /></span></div>
          <b><span className="l-full">{categoryLabel(c)}</span><span className="l-short">{categoryShort(c)}</span></b>
          <span className="st-go">Explore category <ChevronRight size={16} /><em>{counts[c.id] ?? 0}</em></span>
        </button>
      ))}
      {extra}
    </div>
  );
}

export default function Catalog() {
  const db = useDB();
  const cust = useCustomer();
  const s = db.settings;
  const nav = useNavigate();
  const { q, setQ, catsOpen, setCatsOpen } = useSite();
  const visible = visibleProducts(db, cust);
  const cats = db.categories.filter((c) => c.active && visible.some((p) => p.categoryId === c.id));
  const counts = Object.fromEntries(cats.map((c) => [c.id, visible.filter((p) => p.categoryId === c.id).length]));
  const [open, setOpen] = usePost(visible);
  useEffect(() => { if (cust) api.trackView(cust.id); }, [cust?.id]); // eslint-disable-line
  const [buyer, setBuyerState] = useState<CustomerType>(() => (localStorage.getItem(BUYER_KEY) as CustomerType) || cust?.type || 'Consumer');
  const setBuyer = (t: CustomerType) => { setBuyerState(t); localStorage.setItem(BUYER_KEY, t); };

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? visible.filter((p) => words.every((w) => searchText(db, p).includes(w))) : [];
  }, [db, visible, q]);
  const pick = (c: Category) => { setCatsOpen(false); nav(`/catalogue/c/${c.id}`); };

  return (
    <div className="home">
      {q.trim() ? (
        <section className="panel">
          <small className="eyebrow">SEARCH RESULTS</small>
          <h2>{results.length} parts for “{q}”</h2>
          <button className="btn sm" onClick={() => setQ('')}><X size={14} />Clear search</button>
          {results.length === 0 ? <Empty icon={<PackageSearch size={40} />} title="No parts found" text="Try another word, or WhatsApp us a photo of the old part." /> : (
            <div className="p-grid" style={{ marginTop: 14 }}>{results.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
          )}
        </section>
      ) : (
        <>
          <section className="m-intro">
            <small>Chennai · Since 2001</small>
            <h1>Find the right spare part</h1>
          </section>

          <section className="hero-card">
            <div className="hero-txt">
              <small className="eyebrow light">CHENNAI · SINCE 2001</small>
              <h1>Find the right<br />spare part.</h1>
              <p>AC, refrigerator, washing machine and microwave spare parts. Retail, wholesale and technical enquiries.</p>
              <button className="btn white" onClick={() => document.getElementById('cats')?.scrollIntoView({ behavior: 'smooth' })}>Shop by category <ArrowRight size={16} /></button>
            </div>
            <div className="hero-art">{cats[0] && <CategoryCover c={cats[0]} />}</div>
          </section>

          <section className="panel" id="cats">
            <small className="eyebrow">PRODUCT RANGE</small>
            <h2>Shop by category</h2>
            <p className="muted">Choose your appliance to see only its spare parts.</p>
            <CategoryTiles cats={cats} counts={counts} onPick={pick} extra={<Link className="shop-tile m-guides" to="/guides"><span className="st-img"><span className="st-ic"><BookOpen size={24} strokeWidth={1.8} /></span></span><b>Buying guides</b></Link>} />
          </section>

          <section className="panel ba-panel">
            <div className="ba-row">
              <h2 className="h-sm">Browse as</h2>
              <select className="ba-select" value={buyer} onChange={(e) => setBuyer(e.target.value as CustomerType)} aria-label="Browse as">
                {BUYERS.map((b) => <option key={b.type} value={b.type}>{b.label}</option>)}
              </select>
            </div>
            <div className="browse-as">
              {BUYERS.map((b) => (
                <button key={b.type} className={`ba ${buyer === b.type ? 'on' : ''}`} onClick={() => setBuyer(b.type)}>
                  <b.icon size={22} /><span>{b.label}</span>
                </button>
              ))}
            </div>
            <p className="muted tiny center-t">{BUYERS.find((b) => b.type === buyer)?.note}</p>
          </section>

          <section className="cant-find">
            <h3>Can't find your spare part?</h3>
            <p>Send us the original part photo or model number.</p>
            <a className="wa-text" href={waLink(s.whatsapp, `Hello Pushpak, I can't find a spare part. I am a ${buyer}. Sending the part photo / model number:`)} target="_blank" rel="noreferrer"><MessageCircle size={20} />WhatsApp Enquiry</a>
            <Link className="link" to="/guides"><BookOpen size={15} style={{ verticalAlign: -3 }} /> Read our buying guides</Link>
          </section>
        </>
      )}

      {open && <ProductPost p={open} onClose={() => setOpen(null)} onOpen={(p) => setOpen(p)} />}
      {catsOpen && <CategorySheet cats={cats} counts={counts} onPick={pick} onClose={() => setCatsOpen(false)} />}
    </div>
  );
}

export function CategorySheet({ cats, counts, onPick, onClose }: { cats: Category[]; counts: Record<string, number>; onPick: (c: Category) => void; onClose: () => void }) {
  return (
    <div className="overlay sheet-ov" onMouseDown={onClose}>
      <div className="sheet" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h3>Shop by category</h3>
        <CategoryTiles cats={cats} counts={counts} onPick={onPick} />
      </div>
    </div>
  );
}

/** One category only — e.g. customer needs AC parts, sees only AC parts. */
export function CategoryPage() {
  const { id } = useParams();
  const db = useDB();
  const cust = useCustomer();
  const nav = useNavigate();
  const { q, setQ, catsOpen, setCatsOpen } = useSite();
  const visible = visibleProducts(db, cust);
  const c = categoryOf(db, id ?? '');
  const inCat = visible.filter((p) => p.categoryId === id);
  const cats = db.categories.filter((x) => x.active && visible.some((p) => p.categoryId === x.id));
  const counts = Object.fromEntries(cats.map((x) => [x.id, visible.filter((p) => p.categoryId === x.id).length]));
  const [sub, setSub] = useState('');
  const [brand, setBrand] = useState('');
  const [avail, setAvail] = useState('');
  const [sort, setSort] = useState('sub');
  const [showF, setShowF] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  useEffect(() => { const m = window.matchMedia('(max-width: 900px)'); const f = () => setMobile(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const [open, setOpen] = usePost(inCat);
  useEffect(() => { setSub(''); setBrand(''); setAvail(''); }, [id]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return inCat
      .filter((p) => (!sub || p.subcategory === sub) && (!brand || p.brand === brand) && (avail !== 'in' || stockState(p) !== 'out') && words.every((w) => searchText(db, p).includes(w)))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'new' ? +new Date(b.createdAt) - +new Date(a.createdAt) : a.subcategory.localeCompare(b.subcategory) || a.sku.localeCompare(b.sku)));
  }, [db, inCat, q, sub, brand, avail, sort]);

  if (!c || !c.active || !inCat.length) {
    return <div className="home"><section className="panel"><Empty icon={<PackageSearch size={40} />} title="Category not available" text="This category is not available for your account." action={<Link className="btn primary" to="/catalogue">All categories</Link>} /></section></div>;
  }
  const subs = c.subcategories.filter((sc) => inCat.some((p) => p.subcategory === sc.name));
  const groups = sort === 'sub' && !sub && !mobile ? subs.map((sc) => ({ key: sc.name, items: list.filter((p) => p.subcategory === sc.name) })).filter((g) => g.items.length) : [{ key: '', items: list }];

  return (
    <div className="home">
      <section className="cat-hero" style={{ ['--c' as string]: c.color }}>
        <div className="ch-txt">
          <button className="ch-back" onClick={() => nav('/catalogue')}><ArrowLeft size={16} />All categories</button>
          <button className="ch-cats" onClick={() => setCatsOpen(true)}>Categories <ChevronDown size={16} /></button>
          <small className="eyebrow">SPARE PARTS CATALOGUE</small>
          <h1>{categoryLabel(c)}</h1>
          <p className="muted">{c.description} · {inCat.length} parts</p>
        </div>
        <div className="ch-img wm"><CategoryCover c={c} /></div>
      </section>

      <section className="panel">
        <div className="chip-row">
          <button className={`chip ${!sub ? 'on' : ''}`} onClick={() => setSub('')}>All parts <em>{inCat.length}</em></button>
          {subs.map((sc) => <button key={sc.name} className={`chip ${sub === sc.name ? 'on' : ''}`} onClick={() => setSub(sc.name)}>{sc.name} <em>{inCat.filter((p) => p.subcategory === sc.name).length}</em></button>)}
        </div>
        <div className="m-filterbar">
          <span className="muted">{list.length} parts</span>
          <button className={`btn sm ${showF ? 'on' : ''}`} onClick={() => setShowF((v) => !v)}><SlidersHorizontal size={16} />Filter</button>
        </div>
        <div className={`filters ${showF ? 'show' : ''}`}>
          <select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{[...new Set(inCat.map((p) => p.brand))].sort().map((b) => <option key={b}>{b}</option>)}</select>
          {db.settings.showStockInCatalogue && <select value={avail} onChange={(e) => setAvail(e.target.value)}><option value="">Any availability</option><option value="in">In stock only</option></select>}
          <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="sub">By part type</option><option value="name">Name A–Z</option><option value="new">Newest</option></select>
          {(q || brand || avail || sub) && <button className="btn sm" onClick={() => { setQ(''); setBrand(''); setAvail(''); setSub(''); }}><X size={14} />Clear</button>}
        </div>
        {q && <p className="muted tiny">Searching “{q}” inside {c.name} only.</p>}
        {list.length === 0 && <Empty icon={<PackageSearch size={40} />} title="No parts match" text="Clear the filters or WhatsApp us a photo of the old part." />}
        {groups.map((g) => (
          <div key={g.key || 'all'} className="group">
            {g.key && <h3 className="group-h"><i style={{ background: c.color }} />{g.key}<small>{g.items.length}</small></h3>}
            <div className="p-grid">{g.items.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
          </div>
        ))}
      </section>

      <section className="panel">
        <small className="eyebrow">OTHER CATEGORIES</small>
        <CategoryTiles cats={cats.filter((x) => x.id !== c.id)} counts={counts} onPick={(x) => nav(`/catalogue/c/${x.id}`)} />
      </section>

      {open && <ProductPost p={open} onClose={() => setOpen(null)} onOpen={(p) => setOpen(p)} />}
      {catsOpen && <CategorySheet cats={cats} counts={counts} onPick={(x) => { setCatsOpen(false); nav(`/catalogue/c/${x.id}`); }} onClose={() => setCatsOpen(false)} />}
    </div>
  );
}
