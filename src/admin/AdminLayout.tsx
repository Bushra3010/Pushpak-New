import { NavLink, Navigate, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import {
  LayoutDashboard, Package, FolderTree, Tags, ArrowLeftRight, Inbox, Settings, LogOut, Store, Search, Bell, Menu, ChevronRight, Plus,
  Users, Share2, BookOpen, ShieldCheck, Lock, Target, X, MoreHorizontal, UserPlus,
} from 'lucide-react';
import { useDB, notSaved, stockState, useStaff, api, can, ROLE_LABEL, followUpState, isLeadOpen, type Perm } from '../data/store';

export function RequireAuth({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const staff = useStaff();
  if (!staff) return <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />;
  if (staff.role === 'user' && loc.pathname !== '/admin/leads') return <Navigate to="/admin/leads" replace />; // users have only this page
  return <>{children}</>;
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
  '': 'Dashboard', products: 'Item Master', categories: 'Categories & Fields', brands: 'Brands', stock: 'Stock Ledger', enquiries: 'Enquiries', leads: 'Leads',
  settings: 'Website Settings', customers: 'Customers', shares: 'Shared Links', guides: 'Buying Guides', staff: 'Staff & Roles', users: 'Users',
};

export default function AdminLayout() {
  const db = useDB();
  const staff = useStaff()!;
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [loc.pathname, loc.search]);
  const dueLeads = db.leads.filter((l) => { const f = followUpState(l); return f === 'overdue' || f === 'today'; }).length;
  const openLeads = db.leads.filter(isLeadOpen).length;
  const [q, setQ] = useState('');
  const newEnq = db.enquiries.filter((e) => e.status === 'new').length;
  const alerts = db.products.filter((p) => p.status === 'active' && stockState(p) !== 'ok').length;

  const parts = loc.pathname.replace(/^\/admin\/?/, '').split('/');
  const section = titles[parts[0]] ?? 'Admin';
  const sub = parts[1] ? (parts[1] === 'new' ? 'New' : 'Edit') : null;

  type Item = { to: string; icon: typeof Package; label: string; end?: boolean; count?: number; hot?: boolean; perm?: Perm };
  const isUser = staff.role === 'user';
  const groups: { title: string; items: Item[] }[] = isUser ? [
    { title: 'Leads', items: [{ to: '/admin/leads', icon: Target, label: 'My leads', count: dueLeads || openLeads, hot: dueLeads > 0 }] },
  ] : [
    { title: 'Inventory', items: [
      { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
      { to: '/admin/products', icon: Package, label: 'Item Master', count: db.products.length },
      { to: '/admin/categories', icon: FolderTree, label: 'Categories & Fields', perm: 'categories.manage' },
      { to: '/admin/brands', icon: Tags, label: 'Brands', perm: 'brands.manage' },
      { to: '/admin/stock', icon: ArrowLeftRight, label: 'Stock Ledger' },
    ] },
    { title: 'Customers', items: [
      { to: '/admin/leads', icon: Target, label: 'Leads', count: dueLeads || openLeads, hot: dueLeads > 0, perm: 'leads.manage' },
      { to: '/admin/enquiries', icon: Inbox, label: 'Enquiries', count: newEnq, hot: newEnq > 0, perm: 'enquiries.manage' },
      { to: '/admin/customers', icon: Users, label: 'Customers', count: db.customers.filter((c) => c.active).length, perm: 'customers.manage' },
      { to: '/admin/shares', icon: Share2, label: 'Shared Links', perm: 'shares.manage' },
      { to: '/admin/guides', icon: BookOpen, label: 'Buying Guides', perm: 'guides.manage' },
    ] },
    { title: 'System', items: [
      { to: '/admin/users', icon: UserPlus, label: 'Users', count: db.staff.filter((s) => s.role === 'user').length, perm: 'users.manage' },
      { to: '/admin/staff', icon: ShieldCheck, label: 'Staff & Roles', perm: 'staff.manage' },
      { to: '/admin/settings', icon: Settings, label: 'Website Settings', perm: 'settings.manage' },
    ] },
  ];

  return (
    <div className={`erp ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer-open' : ''}`}>
      <div className="side-scrim" onClick={() => setDrawer(false)} />
      <aside className="sidebar">
        <div className="side-brand"><span className="logo-sq">P</span><div className="side-label"><b>PUSHPAK</b><small>Inventory ERP</small></div>
          <button className="icon-btn side-x" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button></div>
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
          <button className="icon-btn" onClick={() => (matchMedia('(max-width: 900px)').matches ? setDrawer(true) : setCollapsed((c) => !c))} aria-label="Toggle menu"><Menu size={18} /></button>
          <b className="m-title">{sub ? `${section} · ${sub}` : section}</b>
          <div className="crumbs"><span>Pushpak ERP</span><ChevronRight size={14} /><span className={sub ? '' : 'cur'}>{section}</span>{sub && <><ChevronRight size={14} /><span className="cur">{sub}</span></>}</div>
          {!isUser && <form className="top-search" onSubmit={(e) => { e.preventDefault(); nav(`/admin/products?q=${encodeURIComponent(q)}`); }}>
            <Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Part ID, name, brand…  (Enter)" />
          </form>}
          {can('products.edit', staff) && <button className="btn primary sm top-new" onClick={() => nav('/admin/products/new')} aria-label="New item"><Plus size={15} /><span>New item</span></button>}
          {!isUser && <button className="icon-btn bell" onClick={() => nav('/admin/products?stock=alert')} title={`${alerts} stock alerts`}><Bell size={18} />{alerts > 0 && <em>{alerts}</em>}</button>}
          <span className={`role-pill r-${staff.role}`}>{ROLE_LABEL[staff.role]}</span>
        </header>
        <div className="content"><NotSaved /><Outlet /></div>
      </div>

      <nav className="a-bnav">
        {!isUser && <><NavLink to="/admin" end><LayoutDashboard size={20} /><span>Home</span></NavLink>
        <NavLink to="/admin/products"><Package size={20} /><span>Items</span></NavLink></>}
        {can('leads.manage', staff) && <NavLink to="/admin/leads"><span className="bn-ic"><Target size={20} />{dueLeads > 0 && <em>{dueLeads}</em>}</span><span>Leads</span></NavLink>}
        {can('shares.manage', staff) && <NavLink to="/admin/shares"><Share2 size={20} /><span>Share</span></NavLink>}
        <button onClick={() => setDrawer(true)}><MoreHorizontal size={20} /><span>More</span></button>
      </nav>
    </div>
  );
}

/** Items, leads and so on that were typed in on this device but never reached the server. */
function NotSaved() {
  useDB();
  const [busy, setBusy] = useState(false);
  const left = notSaved();
  const count = (n: number | undefined, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');
  const other = Object.entries(left).filter(([t]) => t !== 'products' && t !== 'leads').reduce((n, [, r]) => n + (r?.length ?? 0), 0);
  const text = [count(left.products?.length, 'item', 'items'), count(left.leads?.length, 'lead', 'leads'), count(other, 'other entry', 'other entries')].filter(Boolean).join(', ');
  if (!text) return null;
  const names = (left.products ?? []).map((x) => x.name).filter(Boolean);
  return (
    <div className="alert err" role="alert" style={{ margin: '12px 0' }}>
      <span style={{ flex: 1 }}><b>{text} not saved on the server yet.</b> They are safe on this device.
        {names.length > 0 && <><br /><small>{names.slice(0, 8).join(', ')}{names.length > 8 ? ` and ${names.length - 8} more` : ''}</small></>}</span>
      <button className="btn sm primary" disabled={busy} onClick={async () => { setBusy(true); await api.resend(); setBusy(false); }}>{busy ? 'Saving…' : 'Save them now'}</button>
    </div>
  );
}
