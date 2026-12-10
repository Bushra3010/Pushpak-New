import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { useDB } from '../data/store';
import { fmtDate } from '../components/ui';

export default function StockLedger() {
  const db = useDB();
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get('sku') ?? '');
  const [type, setType] = useState('');
  const rows = useMemo(() => {
    const w = q.toLowerCase();
    return db.movements
      .filter((m) => (!w || `${m.sku} ${m.productName} ${m.reference} ${m.reason}`.toLowerCase().includes(w)) && (!type || m.type === type))
      .sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [db.movements, q, type]);
  const tin = rows.filter((r) => r.qty > 0).reduce((s, r) => s + r.qty, 0);
  const tout = rows.filter((r) => r.qty < 0).reduce((s, r) => s - r.qty, 0);
  return (
    <div className="page">
      <div className="page-head"><div><h1>Stock Ledger</h1><p className="muted">Every stock in / out / count entry with running balance.</p></div></div>
      <div className="kpis three">
        <div className="kpi tone-teal"><span className="kpi-ico"><ArrowDownLeft size={18} /></span><div><small>Total inward</small><b>{tin}</b><em>units in filtered entries</em></div></div>
        <div className="kpi tone-red"><span className="kpi-ico"><ArrowUpRight size={18} /></span><div><small>Total outward</small><b>{tout}</b><em>units in filtered entries</em></div></div>
        <div className="kpi tone-blue"><span className="kpi-ico"><SlidersHorizontal size={18} /></span><div><small>Entries</small><b>{rows.length}</b><em>of {db.movements.length} total</em></div></div>
      </div>
      <div className="card flush">
        <div className="toolbar">
          <div className="search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Part ID, item, reference…" /></div>
          <select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option><option value="IN">Stock In</option><option value="OUT">Stock Out</option><option value="ADJUST">Count / Adjust</option></select>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Date &amp; time</th><th>Part ID</th><th>Item</th><th>Type</th><th>Reason</th><th>Reference</th><th className="num">Qty</th><th className="num">Balance</th><th>By</th></tr></thead>
            <tbody>
              {rows.slice(0, 200).map((m) => (
                <tr key={m.id}>
                  <td className="muted">{fmtDate(m.at, true)}</td>
                  <td className="mono"><Link className="link" to={`/admin/products/${m.productId}`}>{m.sku}</Link></td>
                  <td>{m.productName}</td>
                  <td><span className={`badge mv-${m.type}`}>{m.type === 'ADJUST' ? 'COUNT' : m.type}</span></td>
                  <td>{m.reason}</td>
                  <td className="mono muted">{m.reference || '—'}</td>
                  <td className={`num mono ${m.qty >= 0 ? 'green' : 'red'}`}>{m.qty >= 0 ? '+' : ''}{m.qty}</td>
                  <td className="num mono"><b>{m.balance}</b></td>
                  <td className="muted">{m.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
