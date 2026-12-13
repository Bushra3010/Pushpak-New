import { useState } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, MessageCircle, Search, ShieldCheck, ShieldOff, Copy } from 'lucide-react';
import { useDB, api, uid, customerAccessOk } from '../data/store';
import type { Customer, CustomerType } from '../data/types';
import { Modal, useToast, timeAgo, fmtDate } from '../components/ui';

const TYPES: CustomerType[] = ['Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer'];

export default function Customers() {
  const db = useDB();
  const toast = useToast();
  const [edit, setEdit] = useState<Customer | null>(null);
  const [q, setQ] = useState('');
  const site = `${location.origin}${location.pathname}#/catalogue`;
  const list = db.customers.filter((c) => `${c.name} ${c.phone} ${c.city}`.toLowerCase().includes(q.toLowerCase()));
  const invite = (c: Customer) => `Namaste ${c.name}! You now have access to the ${db.settings.companyName} parts catalogue.\n${site}\nMobile: ${c.phone}\nAccess code: ${c.accessCode}\nPlease do not share this code — it is linked to your number.`;

  const blank = (): Customer => ({ id: uid('cu'), name: '', phone: '', city: '', type: 'Technician', accessCode: api.newAccessCode(), active: true, expiresAt: null, allowedCategoryIds: [], canSeePrices: true, canShare: false, lastSeenAt: null, views: 0, createdAt: new Date().toISOString() });

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Customer Access</h1><p className="muted">Only customers you approve here can open the website catalogue and the links you share.</p></div>
        <button className="btn primary" onClick={() => setEdit(blank())}><Plus size={15} />Approve customer</button>
      </div>
      <div className="kpis three">
        <div className="kpi tone-green"><span className="kpi-ico"><ShieldCheck size={18} /></span><div><small>Active access</small><b>{db.customers.filter(customerAccessOk).length}</b><em>can log in now</em></div></div>
        <div className="kpi tone-red"><span className="kpi-ico"><ShieldOff size={18} /></span><div><small>Paused / expired</small><b>{db.customers.filter((c) => !customerAccessOk(c)).length}</b><em>cannot log in</em></div></div>
        <div className="kpi tone-blue"><span className="kpi-ico"><Search size={18} /></span><div><small>Catalogue views</small><b>{db.customers.reduce((n, c) => n + c.views, 0)}</b><em>by approved customers</em></div></div>
      </div>
      <div className="card flush">
        <div className="toolbar"><div className="search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, mobile, city" /></div></div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Customer</th><th>Mobile</th><th>Type</th><th>Access code</th><th>Can see</th><th>Rights</th><th>Status</th><th>Last seen</th><th className="num">Views</th><th></th></tr></thead>
            <tbody>
              {list.map((c) => {
                const ok = customerAccessOk(c);
                return (
                  <tr key={c.id}>
                    <td><b>{c.name}</b><small className="muted">{c.city}</small></td>
                    <td>{c.phone}</td><td className="muted">{c.type}</td>
                    <td className="mono"><b>{c.accessCode}</b></td>
                    <td>{c.allowedCategoryIds.length ? c.allowedCategoryIds.map((id) => db.categories.find((x) => x.id === id)?.name).join(', ') : 'All categories'}</td>
                    <td>{c.canSeePrices && <span className="badge st-active">prices</span>} {c.canShare && <span className="badge st-quoted">can share</span>}</td>
                    <td>{ok ? <span className="badge st-active">active</span> : <span className="badge stock-out">{c.active ? `expired ${fmtDate(c.expiresAt!)}` : 'paused'}</span>}</td>
                    <td className="muted">{c.lastSeenAt ? timeAgo(c.lastSeenAt) : 'Never'}</td>
                    <td className="num">{c.views}</td>
                    <td className="actions">
                      <a className="icon-btn" title="Send access on WhatsApp" target="_blank" rel="noreferrer" href={`https://wa.me/91${c.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(invite(c))}`}><MessageCircle size={15} /></a>
                      <button className="icon-btn" title={c.active ? 'Pause access' : 'Resume access'} onClick={async () => { await api.saveCustomer({ ...c, active: !c.active }); toast(c.active ? 'Access paused' : 'Access resumed'); }}>{c.active ? <ShieldOff size={15} /> : <ShieldCheck size={15} />}</button>
                      <button className="icon-btn" onClick={() => setEdit({ ...c })}><Pencil size={15} /></button>
                      <button className="icon-btn danger" onClick={async () => { await api.deleteCustomer(c.id); toast('Customer removed'); }}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.name ? `Access · ${edit.name}` : 'Approve customer'} width={620}
          footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn primary" onClick={async () => {
              const digits = edit.phone.replace(/\D/g, '');
              if (!edit.name.trim() || digits.length < 10) { toast('Name and 10-digit mobile are required', 'warn'); return; }
              if (db.customers.some((x) => x.id !== edit.id && x.phone.replace(/\D/g, '').slice(-10) === digits.slice(-10))) { toast('This mobile is already approved', 'warn'); return; }
              await api.saveCustomer(edit); toast('Access saved'); setEdit(null);
            }}>Save access</button></>}>
          <div className="form-grid">
            <label className="field"><span>Name / shop name *</span><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <label className="field"><span>Mobile *</span><input inputMode="tel" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></label>
            <label className="field"><span>City / area</span><input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} /></label>
            <label className="field"><span>Customer type</span><select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as CustomerType })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="field"><span>Access code</span>
              <div className="input-group"><input className="mono" value={edit.accessCode} readOnly />
                <button className="btn sm" title="New code" onClick={() => setEdit({ ...edit, accessCode: api.newAccessCode() })}><RefreshCw size={14} /></button>
                <button className="btn sm" title="Copy" onClick={() => { navigator.clipboard?.writeText(edit.accessCode); toast('Code copied'); }}><Copy size={14} /></button></div>
              <small className="hint">Changing the code logs out the old one</small></label>
            <label className="field"><span>Access valid till</span><input type="date" value={edit.expiresAt?.slice(0, 10) ?? ''} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value ? new Date(e.target.value + 'T23:59:59').toISOString() : null })} /><small className="hint">Leave empty = no expiry</small></label>
            <div className="field span2"><span>Categories this customer can see</span>
              <div className="chips-pick">
                <button className={`chip ${!edit.allowedCategoryIds.length ? 'on' : ''}`} onClick={() => setEdit({ ...edit, allowedCategoryIds: [] })}>All categories</button>
                {db.categories.map((c) => (
                  <button key={c.id} className={`chip ${edit.allowedCategoryIds.includes(c.id) ? 'on' : ''}`}
                    onClick={() => setEdit({ ...edit, allowedCategoryIds: edit.allowedCategoryIds.includes(c.id) ? edit.allowedCategoryIds.filter((x) => x !== c.id) : [...edit.allowedCategoryIds, c.id] })}>{c.name}</button>
                ))}
              </div></div>
            <label className="check"><input type="checkbox" checked={edit.canSeePrices} onChange={(e) => setEdit({ ...edit, canSeePrices: e.target.checked })} /> Can see prices</label>
            <label className="check"><input type="checkbox" checked={edit.canShare} onChange={(e) => setEdit({ ...edit, canShare: e.target.checked })} /> Can share items with other approved customers</label>
            <label className="check span2"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Access active</label>
          </div>
        </Modal>
      )}
    </div>
  );
}
