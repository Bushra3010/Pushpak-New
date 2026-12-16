import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Search, Menu, X, Home, LayoutGrid, ClipboardList, MessageCircle, BookOpen, MapPin, Phone, Mail, Clock, LogOut, User } from 'lucide-react';
import { useDB, useCustomer, api } from '../data/store';
import type { Product } from '../data/types';
import { useProtection } from './protect';
import { EnquiryDrawer, type Line } from './Enquiry';

type SiteCtx = {
  q: string; setQ: (q: string) => void;
  lines: Line[]; setLines: (f: (l: Line[]) => Line[]) => void;
  add: (p: Product, qty?: number) => void; openList: () => void;
  catsOpen: boolean; setCatsOpen: (b: boolean) => void;
};
const Ico = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={d} /></svg>;
const Facebook = () => <Ico d="M14 8V6.5c0-.8.2-1.3 1.4-1.3H17V2.2C16.6 2.1 15.6 2 14.5 2 12.1 2 10.5 3.5 10.5 6.2V8H8v3.2h2.5V22H14V11.2h2.6L17 8z" />;
const Instagram = () => <Ico d="M12 7.3A4.7 4.7 0 1 0 12 16.7 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 3.6c2.7 0 3 0 4.1.1 2.7.1 4 1.4 4.1 4.1.1 1.1.1 1.4.1 4.1s0 3-.1 4.1c-.1 2.7-1.4 4-4.1 4.1-1.1.1-1.4.1-4.1.1s-3 0-4.1-.1c-2.7-.1-4-1.4-4.1-4.1C3.7 15 3.6 14.7 3.6 12s0-3 .1-4.1C3.8 5.2 5.1 3.9 7.8 3.8 8.9 3.6 9.3 3.6 12 3.6zM12 2C9.3 2 8.9 2 7.8 2.1 4.2 2.2 2.2 4.2 2.1 7.8 2 8.9 2 9.3 2 12s0 3.1.1 4.2c.1 3.6 2.1 5.6 5.7 5.7 1.1.1 1.5.1 4.2.1s3.1 0 4.2-.1c3.6-.1 5.6-2.1 5.7-5.7.1-1.1.1-1.5.1-4.2s0-3.1-.1-4.2c-.1-3.6-2.1-5.6-5.7-5.7C15.1 2 14.7 2 12 2z" />;
const Youtube = () => <Ico d="M23 7.2s-.2-1.6-.9-2.3c-.9-.9-1.9-.9-2.3-1C16.6 3.6 12 3.6 12 3.6s-4.6 0-7.8.3c-.4.1-1.4.1-2.3 1C1.2 5.6 1 7.2 1 7.2S.8 9.1.8 11v1.8c0 1.9.2 3.8.2 3.8s.2 1.6.9 2.3c.9.9 2 .9 2.6 1 1.8.2 7.5.2 7.5.2s4.6 0 7.8-.3c.4-.1 1.4-.1 2.3-1 .7-.7.9-2.3.9-2.3s.2-1.9.2-3.8V11c0-1.9-.2-3.8-.2-3.8zM9.7 14.9V8.4l6.1 3.3-6.1 3.2z" />;

const Ctx = createContext<SiteCtx>(null!);
export const useSite = () => useContext(Ctx);

const LIST_KEY = 'pushpak-enquiry-list';
export const waLink = (num: string, text: string) => `https://wa.me/${num}?text=${encodeURIComponent(text)}`;

export default function SiteLayout() {
  const db = useDB();
  const s = db.settings;
  const cust = useCustomer();
  const loc = useLocation();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]'));
  useEffect(() => localStorage.setItem(LIST_KEY, JSON.stringify(lines)), [lines]);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const protect = s.protectContent && loc.pathname !== '/login';
  useProtection(protect);

  const isOpenRoute = loc.pathname === '/login' || loc.pathname.startsWith('/s/');
  // A shared link shows only what was shared: no catalogue menus, search or categories to get lost in.
  const focus = loc.pathname.startsWith('/s/');
  if (s.requireCatalogueLogin && !cust && !isOpenRoute) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;

  const add = (p: Product, qty = 1) => setLines((l) => (l.some((x) => x.productId === p.id) ? l.map((x) => (x.productId === p.id ? { ...x, qty: x.qty + qty } : x)) : [...l, { productId: p.id, qty }]));
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const search = (e: React.FormEvent) => { e.preventDefault(); if (!loc.pathname.startsWith('/catalogue')) nav('/catalogue'); };
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(s.mapQuery)}&output=embed`;

  return (
    <Ctx.Provider value={{ q, setQ, lines, setLines, add, openList: () => setListOpen(true), catsOpen, setCatsOpen }}>
      <div className={`site ${focus ? 'focus' : ''}`}>
        <div className="strip">
          <span>{cust ? <>Welcome, <b>{cust.name}</b></> : 'Approved customers only · Private catalogue'}</span>
          <span className="strip-r"><span className="hrs"><Clock size={13} />{s.hours.split('·')[0]}</span><a href={`tel:${s.phone.replace(/\s/g, '')}`}><Phone size={13} />{s.phone}</a></span>
        </div>
        <header className="s-head">
          <div className="s-head-row">
            <Link to="/catalogue" className="s-logo"><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></Link>
            <nav className="s-nav">
              <NavLink to="/catalogue" end>Home</NavLink>
              <a onClick={() => setCatsOpen(true)}>Categories</a>
              <NavLink to="/guides">Buying Guides</NavLink>
              <a href="#contact" onClick={(e) => { e.preventDefault(); document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }); }}>Contact</a>
            </nav>
            <div className="s-actions">
              <button className="s-pill" onClick={() => setListOpen(true)}>Enquiry <em>{count}</em></button>
              <button className="s-icon" onClick={() => setMenu(true)} aria-label="Menu"><Menu size={20} /></button>
            </div>
          </div>
          {!isOpenRoute && (
            <form className="s-search" onSubmit={search}>
              <Search size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search part, model, size or ID" />
              {q && <button type="button" className="clr" onClick={() => setQ('')}><X size={16} /></button>}
              <button className="go">Search</button>
            </form>
          )}
        </header>

        <main className="s-main"><Outlet /></main>

        <footer className="s-foot" id="contact">
          <div className="f-grid">
            <div>
              <div className="s-logo light"><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div>
              <p>{s.about}</p>
              <div className="socials">
                {s.facebook && <a href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook /></a>}
                {s.instagram && <a href={s.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram /></a>}
                {s.youtube && <a href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube"><Youtube /></a>}
                <a href={waLink(s.whatsapp, 'Hello Pushpak, I need a spare part.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="wa-ic"><MessageCircle size={18} /></a>
              </div>
            </div>
            <div>
              <h5>Visit our shop</h5>
              <p className="f-line"><MapPin size={16} />{s.address}</p>
              <p className="f-line"><Clock size={16} />{s.hours}</p>
              <p className="f-line"><Phone size={16} /><a href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></p>
              <p className="f-line"><Mail size={16} /><a href={`mailto:${s.email}`}>{s.email}</a></p>
              <a className="btn wa f-chat" href={waLink(s.whatsapp, 'Hello Pushpak, I need a spare part.')} target="_blank" rel="noreferrer"><MessageCircle size={16} />Chat on WhatsApp</a>
            </div>
            <div className="f-cta">
              <h5>Check availability</h5>
              <p>Share your part ID or appliance model.</p>
              <div className="f-cta-btns">
                <a className="btn f-call" href={`tel:${s.phone.replace(/\s/g, '')}`}><Phone size={16} />Call</a>
                <a className="btn wa" href={waLink(s.whatsapp, 'Hello Pushpak, please check availability for this part:')} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>
              </div>
              <a className="f-maplink" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.mapQuery)}`} target="_blank" rel="noreferrer"><MapPin size={16} />Find us on Google Maps ↗</a>
            </div>
            <div className="f-map"><iframe title="Shop location" loading="lazy" src={mapSrc} /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.mapQuery)}`} target="_blank" rel="noreferrer">Open in Google Maps ↗</a></div>
          </div>
          <div className="f-bottom">
            <span>© {new Date().getFullYear()} {s.companyName} · GSTIN {s.gstin}</span>
            <span>
              <Link to="/catalogue">Catalogue</Link> · <Link to="/guides">Buying guides</Link> · <Link to="/admin">Staff login</Link>
            </span>
          </div>
        </footer>

        <a className="wa-float" href={waLink(s.whatsapp, 'Hello Pushpak, I need a spare part.')} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={26} /></a>

        {focus ? (
          <nav className="bottom-nav">
            <a href={`tel:${s.phone.replace(/\s/g, '')}`}><Phone size={21} /><span>Call</span></a>
            <button className={listOpen ? 'active' : ''} onClick={() => setListOpen(true)}><span className="bn-ic"><ClipboardList size={21} />{count > 0 && <em>{count}</em>}</span><span>My list</span></button>
            <a href={waLink(s.whatsapp, 'Hello Pushpak, about the parts you shared with me:')} target="_blank" rel="noreferrer"><MessageCircle size={21} /><span>WhatsApp</span></a>
          </nav>
        ) : <nav className="bottom-nav">
          <NavLink to="/catalogue" end><Home size={21} /><span>Home</span></NavLink>
          <button onClick={() => { nav('/catalogue'); setTimeout(() => (document.querySelector('.s-search input') as HTMLInputElement)?.focus(), 60); }}><Search size={21} /><span>Search</span></button>
          <button className={catsOpen ? 'active' : ''} onClick={() => { setCatsOpen(true); if (!loc.pathname.startsWith('/catalogue')) nav('/catalogue'); }}><LayoutGrid size={21} /><span>Categories</span></button>
          <button className={listOpen ? 'active' : ''} onClick={() => setListOpen(true)}><span className="bn-ic"><ClipboardList size={21} />{count > 0 && <em>{count}</em>}</span><span>Enquiry</span></button>
          <a href={waLink(s.whatsapp, 'Hello Pushpak, I need a spare part.')} target="_blank" rel="noreferrer"><MessageCircle size={21} /><span>WhatsApp</span></a>
        </nav>}

        {menu && (
          <div className="overlay right" onMouseDown={() => setMenu(false)}>
            <aside className="drawer s-menu" onMouseDown={(e) => e.stopPropagation()}>
              <div className="modal-head"><h3>Menu</h3><button className="icon-btn" onClick={() => setMenu(false)}><X size={18} /></button></div>
              <div className="drawer-body">
                {cust && <div className="me"><span className="avatar">{cust.name[0]}</span><div><b>{cust.name}</b><small>{cust.phone} · {cust.type}</small></div></div>}
                <Link to="/catalogue"><Home size={18} />Home</Link>
                <a onClick={() => { setMenu(false); setCatsOpen(true); }}><LayoutGrid size={18} />Categories</a>
                <Link to="/guides"><BookOpen size={18} />Buying guides</Link>
                <a onClick={() => { setMenu(false); setListOpen(true); }}><ClipboardList size={18} />My enquiry list ({count})</a>
                <a href={waLink(s.whatsapp, 'Hello Pushpak')} target="_blank" rel="noreferrer"><MessageCircle size={18} />WhatsApp us</a>
                <a href="#contact" onClick={(e) => { e.preventDefault(); setMenu(false); document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }); }}><MapPin size={18} />Shop address &amp; map</a>
                {cust ? <a onClick={() => { api.customerLogout(); nav('/login'); }}><LogOut size={18} />Sign out</a> : <Link to="/login"><User size={18} />Customer login</Link>}
              </div>
            </aside>
          </div>
        )}
        <EnquiryDrawer open={listOpen} onClose={() => setListOpen(false)} lines={lines} setLines={setLines} />
        {protect && <div className="shield-msg">Protected content · {s.companyName}</div>}
      </div>
    </Ctx.Provider>
  );
}
