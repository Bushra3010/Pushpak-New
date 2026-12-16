import { Link, useNavigate } from 'react-router-dom';
import { Package, Boxes, AlertTriangle, PackageX, Inbox, IndianRupee, ArrowUpRight, ArrowDownRight, Target, CalendarClock, FileX2, FileCheck2, Trophy, Plus } from 'lucide-react';
import { useDB, stockState, categoryOf, can, useStaff, followUpState } from '../data/store';
import { leadFilters, AgeTag, FollowUpTag } from './Leads';
import { StockBadge, StatusBadge, inr, timeAgo } from '../components/ui';
import { PartImage } from '../components/PartImage';

export default function Dashboard() {
  const db = useDB();
  const nav = useNavigate();
  const staff = useStaff();
  const canCost = can('products.cost', staff);
  const lg = leadFilters(db.leads);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const wonMonth = lg.won.filter((l) => l.closedAt && +new Date(l.closedAt) >= monthStart);
  const lostMonth = lg.lost.filter((l) => l.closedAt && +new Date(l.closedAt) >= monthStart);
  const rank = (l: (typeof lg.open)[number]) => ({ overdue: 0, today: 1, later: 3 } as const)[followUpState(l) ?? 'later'] ?? 2;
  const urgent = [...lg.open].sort((a, b) => rank(a) - rank(b) || +new Date(a.createdAt) - +new Date(b.createdAt)).slice(0, 6);
  const active = db.products.filter((p) => p.status !== 'archived');
  const units = active.reduce((s, p) => s + p.stockQty, 0);
  const low = active.filter((p) => stockState(p) === 'low');
  const out = active.filter((p) => stockState(p) === 'out');
  const value = active.reduce((s, p) => s + p.stockQty * (p.costPrice ?? 0), 0);
  const openEnq = db.enquiries.filter((e) => e.status === 'new' || e.status === 'in-progress');

  const byCat = db.categories.map((c) => {
    const ps = active.filter((p) => p.categoryId === c.id);
    return { c, items: ps.length, units: ps.reduce((s, p) => s + p.stockQty, 0), value: ps.reduce((s, p) => s + p.stockQty * (p.costPrice ?? 0), 0), alerts: ps.filter((p) => stockState(p) !== 'ok').length };
  });
  const maxVal = Math.max(1, ...byCat.map((b) => b.value));
  const totalItems = Math.max(1, active.length);

  const weekIn = db.movements.filter((m) => m.qty > 0 && Date.now() - +new Date(m.at) < 7 * 864e5).reduce((s, m) => s + m.qty, 0);
  const weekOut = db.movements.filter((m) => m.qty < 0 && Date.now() - +new Date(m.at) < 7 * 864e5).reduce((s, m) => s - m.qty, 0);

  const kpis = [
    { icon: Package, label: 'Total items (SKUs)', value: active.length, sub: `${db.categories.length} categories · ${db.brands.length} brands`, tone: 'blue', to: '/admin/products' },
    { icon: Boxes, label: 'Units in stock', value: units.toLocaleString('en-IN'), sub: <><ArrowUpRight size={13} className="up" />{weekIn} in · <ArrowDownRight size={13} className="down" />{weekOut} out (7d)</>, tone: 'teal', to: '/admin/stock' },
    ...(canCost ? [{ icon: IndianRupee, label: 'Stock value (cost)', value: inr(value), sub: 'Excludes price-on-request items', tone: 'violet', to: '/admin/products' }] : [{ icon: IndianRupee, label: 'Approved customers', value: db.customers.filter((c) => c.active).length, sub: `${db.shares.length} private links shared`, tone: 'violet', to: '/admin/shares' }]),
    { icon: AlertTriangle, label: 'Low stock', value: low.length, sub: 'At or below reorder level', tone: 'amber', to: '/admin/products?stock=low' },
    { icon: PackageX, label: 'Out of stock', value: out.length, sub: 'Needs purchase', tone: 'red', to: '/admin/products?stock=out' },
    { icon: Inbox, label: 'Open enquiries', value: openEnq.length, sub: `${db.enquiries.length} total received`, tone: 'green', to: '/admin/enquiries' },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Dashboard</h1><p className="muted">Inventory overview · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
        <div className="row gap"><Link to="/catalogue" target="_blank" className="btn">View catalogue ↗</Link><Link to="/admin/products/new" className="btn primary">+ New item</Link></div>
      </div>

      <div className="kpis">
        {kpis.map((k) => (
          <Link to={k.to} key={k.label} className={`kpi tone-${k.tone}`}>
            <span className="kpi-ico"><k.icon size={18} /></span>
            <div><small>{k.label}</small><b>{k.value}</b><em>{k.sub}</em></div>
          </Link>
        ))}
      </div>

      {can('leads.manage', staff) && (
        <section className="card leads-card">
          <div className="card-head"><h3>Leads &amp; follow-ups</h3><div className="row gap"><Link to="/admin/leads?id=new" className="btn sm primary"><Plus size={14} />Add lead</Link><Link to="/admin/leads" className="link tiny">All leads</Link></div></div>
          <div className="lead-stats">
            <Link to="/admin/leads?f=open" className="ls"><Target size={18} /><b>{lg.open.length}</b><small>Pending</small></Link>
            <Link to="/admin/leads?f=due" className="ls warn"><CalendarClock size={18} /><b>{lg.due.length}</b><small>Follow-up due</small></Link>
            <Link to="/admin/leads?f=noquote" className="ls amber"><FileX2 size={18} /><b>{lg.noquote.length}</b><small>Quote not sent</small></Link>
            <Link to="/admin/leads?f=quoted" className="ls blue"><FileCheck2 size={18} /><b>{lg.quoted.length}</b><small>Quote sent</small></Link>
            <Link to="/admin/leads?f=won" className="ls green"><Trophy size={18} /><b>{wonMonth.length}<span className="muted"> / {lostMonth.length}</span></b><small>Won / lost this month</small></Link>
          </div>
          <div className="list">
            {urgent.map((l) => (
              <Link to={`/admin/leads?id=${l.id}`} key={l.id} className="list-row lead-mini">
                <div className="grow"><b>{l.name}</b><small className="muted">{l.requirement}</small>
                  <div className="lr-tags"><AgeTag l={l} /><FollowUpTag l={l} />{l.quotationSent ? <span className="lt q-yes"><FileCheck2 size={13} />Quote sent</span> : <span className="lt q-no"><FileX2 size={13} />Quote not sent</span>}</div></div>
              </Link>
            ))}
            {urgent.length === 0 && <p className="muted pad">No pending leads. 🎉</p>}
          </div>
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Category-wise inventory</h3><Link to="/admin/categories" className="link tiny">Manage categories</Link></div>
          <table className="tbl compact">
            <thead><tr><th>Category</th><th className="num">Items</th><th className="num">Units</th><th style={{ width: '34%' }}>Stock value</th><th className="num">Alerts</th></tr></thead>
            <tbody>
              {byCat.map(({ c, items, units, value, alerts }) => (
                <tr key={c.id} className="click" onClick={() => nav(`/admin/products?cat=${c.id}`)}>
                  <td><span className="dot" style={{ background: c.color }} />{c.name}</td>
                  <td className="num">{items}</td>
                  <td className="num">{units.toLocaleString('en-IN')}</td>
                  <td><div className="bar"><i style={{ width: `${(value / maxVal) * 100}%`, background: c.color }} /></div>{canCost && <small className="muted">{inr(value)}</small>}</td>
                  <td className="num">{alerts ? <span className="badge stock-low">{alerts}</span> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="stack-bar">
            {byCat.map(({ c, items }) => <i key={c.id} title={`${c.name}: ${items}`} style={{ width: `${(items / totalItems) * 100}%`, background: c.color }} />)}
          </div>
          <div className="legend">{byCat.map(({ c, items }) => <span key={c.id}><i style={{ background: c.color }} />{c.name} ({items})</span>)}</div>
        </section>

        <section className="card">
          <div className="card-head"><h3>Reorder alerts</h3><Link to="/admin/products?stock=alert" className="link tiny">View all</Link></div>
          <div className="list">
            {[...out, ...low].slice(0, 7).map((p) => (
              <Link to={`/admin/products/${p.id}`} key={p.id} className="list-row">
                <PartImage product={p} category={categoryOf(db, p.categoryId)} className="thumb" />
                <div className="grow"><b>{p.name}</b><small className="mono">{p.sku} · {p.location || 'No location'}</small></div>
                <div className="right"><StockBadge p={p} /><small className="muted">Reorder at {p.reorderLevel}</small></div>
              </Link>
            ))}
            {low.length + out.length === 0 && <p className="muted pad">All items are above reorder level.</p>}
          </div>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Latest enquiries</h3><Link to="/admin/enquiries" className="link tiny">Open inbox</Link></div>
          <table className="tbl compact">
            <thead><tr><th>No.</th><th>Customer</th><th>Type</th><th className="num">Items</th><th>Status</th><th>Received</th></tr></thead>
            <tbody>
              {db.enquiries.slice(0, 5).map((e) => (
                <tr key={e.id} className="click" onClick={() => nav(`/admin/enquiries?id=${e.id}`)}>
                  <td className="mono">{e.number}</td><td>{e.customerName}</td><td className="muted">{e.customerType}</td>
                  <td className="num">{e.items.length}</td><td><StatusBadge value={e.status} /></td><td className="muted">{timeAgo(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <div className="card-head"><h3>Recent activity</h3></div>
          <ul className="timeline">
            {db.activity.slice(0, 7).map((a) => (
              <li key={a.id}><i /><div><b>{a.action}</b> <span className="muted">· {a.detail}</span><small>{a.user} · {timeAgo(a.at)}</small></div></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
