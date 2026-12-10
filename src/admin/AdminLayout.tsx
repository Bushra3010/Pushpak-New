import { NavLink, Navigate, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard, Package, FolderTree, Tags, ArrowLeftRight, Inbox, Settings, LogOut, Store, Search, Bell, Menu, ChevronRight, Plus,
} from 'lucide-react';
import { useDB, stockState } from '../data/store';

const AUTH = 'pushpak-erp-auth';
export const isAuthed = () => sessionStorage.getItem(AUTH) === '1';
export const signIn = () => sessionStorage.setItem(AUTH, '1');
export const signOut = () => sessionStorage.removeItem(AUTH);

export function RequireAuth({ children }: { children: ReactNode }) {
  const loc = useLocation();
  return isAuthed() ? <>{children}</> : <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />;
}

const titles: Record<string, string> = {
  '': 'Dashboard', products: 'Item Master', categories: 'Categories', brands: 'Brands', stock: 'Stock Ledger', enquiries: 'Enquiries', settings: 'Settings',
};

export default function AdminLayout() {
  const db = useDB();
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [q, setQ] = useState('');
  const newEnq = db.enquiries.filter((e) => e.status === 'new').length;
  const alerts = db.products.filter((p) => p.status === 'active' && stockState(p) !== 'ok').length;

  const parts = loc.pathname.replace(/^\/admin\/?/, '').split('/');
  const section = titles[parts[0]] ?? 'Admin';
  const sub = parts[0] === 'products' && parts[1] ? (parts[1] === 'new' ? 'New item' : 'Edit item') : null;

  const items = [
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/admin/products', icon: Package, label: 'Item Master', count: db.products.length },
    { to: '/admin/categories', icon: FolderTree, label: 'Categories' },
    { to: '/admin/brands', icon: Tags, label: 'Brands' },
    { to: '/admin/stock', icon: ArrowLeftRight, label: 'Stock Ledger' },
    { to: '/admin/enquiries', icon: Inbox, label: 'Enquiries', count: newEnq, hot: newEnq > 0 },
  ];

  return (
    <div className={`erp ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="side-brand"><span className="logo-sq">P</span><div className="side-label"><b>PUSHPAK</b><small>Inventory ERP</small></div></div>
        <div className="side-section side-label">Main</div>
        <nav>
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end} className="side-link" title={it.label}>
              <it.icon size={18} /><span className="side-label">{it.label}</span>
              {it.count ? <em className={`side-count ${it.hot ? 'hot' : ''}`}>{it.count}</em> : null}
            </NavLink>
          ))}
        </nav>
        <div className="side-section side-label">System</div>
        <nav>
          <NavLink to="/admin/settings" className="side-link" title="Settings"><Settings size={18} /><span className="side-label">Settings</span></NavLink>
          <Link to="/catalogue" target="_blank" className="side-link" title="Open catalogue"><Store size={18} /><span className="side-label">Open Catalogue ↗</span></Link>
        </nav>
        <div className="side-foot">
          <div className="user-chip"><span className="avatar">A</span><div className="side-label"><b>Admin</b><small>Owner</small></div></div>
          <button className="side-link" onClick={() => { signOut(); nav('/admin/login'); }} title="Sign out"><LogOut size={18} /><span className="side-label">Sign out</span></button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setCollapsed((c) => !c)} aria-label="Toggle menu"><Menu size={18} /></button>
          <div className="crumbs"><span>Pushpak ERP</span><ChevronRight size={14} /><span className={sub ? '' : 'cur'}>{section}</span>{sub && <><ChevronRight size={14} /><span className="cur">{sub}</span></>}</div>
          <form className="top-search" onSubmit={(e) => { e.preventDefault(); nav(`/admin/products?q=${encodeURIComponent(q)}`); }}>
            <Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Part ID, name, brand…  (Enter)" />
          </form>
          <button className="btn primary sm" onClick={() => nav('/admin/products/new')}><Plus size={15} />New item</button>
          <button className="icon-btn bell" onClick={() => nav('/admin/products?stock=alert')} title={`${alerts} stock alerts`}><Bell size={18} />{alerts > 0 && <em>{alerts}</em>}</button>
          <span className="demo-pill">DEMO DATA</span>
        </header>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}
