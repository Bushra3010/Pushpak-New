import { NavLink, Navigate, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard, Package, FolderTree, Tags, ArrowLeftRight, Inbox, Settings, LogOut, Store, Search, Bell, Menu, ChevronRight, Plus,
  Users, Share2, BookOpen, ShieldCheck, Lock,
} from 'lucide-react';
import { useDB, stockState, useStaff, api, can, ROLE_LABEL, type Perm } from '../data/store';

export function RequireAuth({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const staff = useStaff();
  return staff ? <>{children}</> : <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />;
}

/** Wrap a page that needs a permission. */
export function RequirePerm({ perm, children }: { perm: Perm; children: ReactNode }) {
  const staff = useStaff();
  if (can(perm, staff)) return <>{children}</>;
  return (
    <div className="empty" style={{ paddingTop: 80 }}>
      <Lock size={36} /><h4>No access</h4>
      <p>Your role ({staff ? ROLE_LABEL[staff.role] : '—'}) cannot open this page. Ask the Super Admin for access.</p>
      <Link to="/admin" className="btn">Back to dashboard</Link>
    </div>
  );
}

const titles: Record<string, string> = {
  '': 'Dashboard', products: 'Item Master', categories: 'Categories & Fields', brands: 'Brands', stock: 'Stock Ledger', enquiries: 'Enquiries',
  settings: 'Website Settings', customers: 'Customer Access', shares: 'Shared Links', guides: 'Buying Guides', staff: 'Staff & Roles',
};

export default function AdminLayout() {
  const db = useDB();
  const staff = useStaff()!;
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [q, setQ] = useState('');
  const newEnq = db.enquiries.filter((e) => e.status === 'new').length;
  const alerts = db.products.filter((p) => p.status === 'active' && stockState(p) !== 'ok').length;

  const parts = loc.pathname.replace(/^\/admin\/?/, '').split('/');
  const section = titles[parts[0]] ?? 'Admin';
  const sub = parts[1] ? (parts[1] === 'new' ? 'New' : 'Edit') : null;

  type Item = { to: string; icon: typeof Package; label: string; end?: boolean; count?: number; hot?: boolean; perm?: Perm };
  const groups: { title: string; items: Item[] }[] = [
    { title: 'Inventory', items: [
      { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
      { to: '/admin/products', icon: Package, label: 'Item Master', count: db.products.length },
      { to: '/admin/categories', icon: FolderTree, label: 'Categories & Fields', perm: 'categories.manage' },
      { to: '/admin/brands', icon: Tags, label: 'Brands', perm: 'brands.manage' },
      { to: '/admin/stock', icon: ArrowLeftRight, label: 'Stock Ledger' },
    ] },
    { title: 'Customers', items: [
      { to: '/admin/enquiries', icon: Inbox, label: 'Enquiries', count: newEnq, hot: newEnq > 0, perm: 'enquiries.manage' },
      { to: '/admin/customers', icon: Users, label: 'Customer Access', count: db.customers.filter((c) => c.active).length, perm: 'customers.manage' },
      { to: '/admin/shares', icon: Share2, label: 'Shared Links', perm: 'shares.manage' },
      { to: '/admin/guides', icon: BookOpen, label: 'Buying Guides', perm: 'guides.manage' },
    ] },
    { title: 'System', items: [
      { to: '/admin/staff', icon: ShieldCheck, label: 'Staff & Roles', perm: 'staff.manage' },
      { to: '/admin/settings', icon: Settings, label: 'Website Settings', perm: 'settings.manage' },
    ] },
  ];

  return (
    <div className={`erp ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="side-brand"><span className="logo-sq">P</span><div className="side-label"><b>PUSHPAK</b><small>Inventory ERP</small></div></div>
        {groups.map((g) => {
          const items = g.items.filter((it) => !it.perm || can(it.perm, staff));
          if (!items.length) return null;
          return (
            <div key={g.title}>
              <div className="side-section side-label">{g.title}</div>
              <nav>
                {items.map((it) => (
                  <NavLink key={it.to} to={it.to} end={it.end} className="side-link" title={it.label}>
                    <it.icon size={18} /><span className="side-label">{it.label}</span>
                    {it.count ? <em className={`side-count ${it.hot ? 'hot' : ''}`}>{it.count}</em> : null}
                  </NavLink>
                ))}
              </nav>
            </div>
          );
        })}
        <nav style={{ marginTop: 8 }}>
          <Link to="/catalogue" target="_blank" className="side-link" title="Open website"><Store size={18} /><span className="side-label">Open Website ↗</span></Link>
        </nav>
        <div className="side-foot">
          <div className="user-chip"><span className="avatar">{staff.name[0]}</span><div className="side-label"><b>{staff.name}</b><small className={`role-tag r-${staff.role}`}>{ROLE_LABEL[staff.role]}</small></div></div>
          <button className="side-link" onClick={() => { api.staffLogout(); nav('/admin/login'); }} title="Sign out"><LogOut size={18} /><span className="side-label">Sign out</span></button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setCollapsed((c) => !c)} aria-label="Toggle menu"><Menu size={18} /></button>
          <div className="crumbs"><span>Pushpak ERP</span><ChevronRight size={14} /><span className={sub ? '' : 'cur'}>{section}</span>{sub && <><ChevronRight size={14} /><span className="cur">{sub}</span></>}</div>
          <form className="top-search" onSubmit={(e) => { e.preventDefault(); nav(`/admin/products?q=${encodeURIComponent(q)}`); }}>
            <Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Part ID, name, brand…  (Enter)" />
          </form>
          {can('products.edit', staff) && <button className="btn primary sm" onClick={() => nav('/admin/products/new')}><Plus size={15} />New item</button>}
          <button className="icon-btn bell" onClick={() => nav('/admin/products?stock=alert')} title={`${alerts} stock alerts`}><Bell size={18} />{alerts > 0 && <em>{alerts}</em>}</button>
          <span className={`role-pill r-${staff.role}`}>{ROLE_LABEL[staff.role]}</span>
        </header>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}
