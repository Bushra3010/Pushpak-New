import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, ArrowLeft, MessageCircle } from 'lucide-react';
import { useDB, categoryOf, useCustomer } from '../data/store';
import type { Product } from '../data/types';
import { fmtDate, Empty } from '../components/ui';
import { ProductCard, ProductPost, visibleProducts } from './ProductPost';
import { waLink } from './SiteLayout';

export default function GuidesPage() {
  const db = useDB();
  const [cat, setCat] = useState('');
  const guides = db.guides.filter((g) => g.status === 'published' && (!cat || g.categoryId === cat));
  const cats = db.categories.filter((c) => db.guides.some((g) => g.status === 'published' && g.categoryId === c.id));
  return (
    <div className="home">
      <section className="panel">
        <small className="eyebrow">BUYING GUIDES</small>
        <h2>Choose the right part, first time</h2>
        <p className="muted">Simple tips from our counter team.</p>
        <div className="chip-row">
          <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>All</button>
          {cats.map((c) => <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{c.name}</button>)}
        </div>
        {guides.length === 0 ? <Empty icon={<BookOpen size={36} />} title="No guides yet" /> : (
          <div className="guide-grid">
            {guides.map((g) => {
              const c = categoryOf(db, g.categoryId);
              return (
                <Link key={g.id} to={`/guides/${g.id}`} className="guide-tile" style={{ ['--c' as string]: c?.color }}>
                  <span className="g-cat">{c?.name}</span>
                  <h3>{g.title}</h3>
                  <p>{g.summary}</p>
                  <small>{g.sections.length} steps · Read guide →</small>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function GuideDetail() {
  const { id } = useParams();
  const db = useDB();
  const cust = useCustomer();
  const [open, setOpen] = useState<Product | null>(null);
  const g = db.guides.find((x) => x.id === id && x.status === 'published');
  if (!g) return <div className="home"><section className="panel"><Empty icon={<BookOpen size={36} />} title="Guide not found" action={<Link to="/guides" className="btn">All guides</Link>} /></section></div>;
  const c = categoryOf(db, g.categoryId);
  const vis = visibleProducts(db, cust);
  const prods = g.productIds.map((pid) => vis.find((p) => p.id === pid)).filter(Boolean) as Product[];
  return (
    <div className="home">
      <section className="panel guide-read">
        <Link to="/guides" className="link"><ArrowLeft size={15} style={{ verticalAlign: -3 }} /> All buying guides</Link>
        <small className="eyebrow" style={{ marginTop: 14 }}>{c?.name.toUpperCase()} · BUYING GUIDE</small>
        <h2>{g.title}</h2>
        <p className="lead">{g.summary}</p>
        <small className="muted">Updated {fmtDate(g.updatedAt)}</small>
        <ol className="steps">
          {g.sections.map((s) => <li key={s.id}><h4>{s.heading}</h4><p>{s.body}</p></li>)}
        </ol>
        <a className="btn wa" href={waLink(db.settings.whatsapp, `Hello Pushpak, I read the guide "${g.title}" and need help choosing a part.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} />Still unsure? Ask us on WhatsApp</a>
      </section>
      {prods.length > 0 && (
        <section className="panel">
          <small className="eyebrow">RECOMMENDED PARTS</small>
          <h2>Parts mentioned in this guide</h2>
          <div className="p-grid">{prods.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
        </section>
      )}
      {open && <ProductPost p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
