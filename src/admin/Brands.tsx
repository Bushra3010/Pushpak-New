import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Plus } from 'lucide-react';
import { useDB, api } from '../data/store';
import { useToast, fmtDate } from '../components/ui';

export default function Brands() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const add = async () => {
    const n = name.trim();
    if (!n) return;
    if (db.brands.some((b) => b.name.toLowerCase() === n.toLowerCase())) { toast(`Brand “${n}” already exists`, 'warn'); return; }
    await api.addBrand(n); setName(''); toast(`Brand “${n}” added`);
  };
  return (
    <div className="page narrow">
      <div className="page-head"><div><h1>Brands</h1><p className="muted">Manufacturer / brand master used in items and catalogue filters.</p></div></div>
      <div className="card flush">
        <div className="toolbar">
          <div className="search"><Plus size={15} /><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Add a brand, e.g. Daikin" /></div>
          <button className="btn primary" onClick={add}>Add brand</button>
        </div>
        <table className="tbl">
          <thead><tr><th>Brand</th><th className="num">Items</th><th className="num">Units in stock</th><th>Added</th><th></th></tr></thead>
          <tbody>
            {db.brands.map((b) => {
              const ps = db.products.filter((p) => p.brand === b.name);
              return (
                <tr key={b.id}>
                  <td><b>{b.name}</b></td>
                  <td className="num"><button className="link" onClick={() => nav(`/admin/products?brand=${encodeURIComponent(b.name)}`)}>{ps.length}</button></td>
                  <td className="num">{ps.reduce((s, p) => s + p.stockQty, 0)}</td>
                  <td className="muted">{fmtDate(b.createdAt)}</td>
                  <td className="actions"><button className="icon-btn danger" title={ps.length ? 'In use by items' : 'Delete'} disabled={ps.length > 0}
                    onClick={async () => { await api.deleteBrand(b.id); toast(`Brand “${b.name}” removed`); }}><Trash2 size={15} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
