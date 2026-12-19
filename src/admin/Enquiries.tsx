import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Phone, MapPin, MessageCircle, Inbox, Target } from 'lucide-react';
import { useDB, api, useStaff, can, canSeeLeadPhones, maskPhone } from '../data/store';
import type { Lead } from '../data/types';
import { LeadModal, blankLead } from './Leads';
import type { EnquiryStatus } from '../data/types';
import { StatusBadge, StockBadge, Empty, useToast, fmtDate, timeAgo, inr } from '../components/ui';

const STATUSES: EnquiryStatus[] = ['new', 'in-progress', 'quoted', 'closed'];

export default function Enquiries() {
  const db = useDB();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const staff = useStaff()!;
  const seePhones = canSeeLeadPhones(staff);
  const navTo = useNavigate();
  const [newLead, setNewLead] = useState<Lead | null>(null);
  const list = useMemo(() => db.enquiries.filter((e) =>
    (!st || e.status === st) && (!q || `${e.number} ${e.customerName} ${seePhones ? e.phone : ''} ${e.city}`.toLowerCase().includes(q.toLowerCase()))), [db.enquiries, q, st]);
  const selId = sp.get('id') ?? list[0]?.id;
  const e = db.enquiries.find((x) => x.id === selId);
  const est = e?.items.reduce((s, it) => s + it.qty * (db.products.find((p) => p.id === it.productId)?.sellingPrice ?? 0), 0) ?? 0;

  return (
    <div className="page">
      <div className="page-head"><div><h1>Enquiries</h1><p className="muted">Requirement lists sent by customers from the catalogue.</p></div></div>
      <div className="tabs">
        <button className={!st ? 'on' : ''} onClick={() => setSt('')}>All <em>{db.enquiries.length}</em></button>
        {STATUSES.map((s) => <button key={s} className={st === s ? 'on' : ''} onClick={() => setSt(s)}>{s.replace('-', ' ')} <em>{db.enquiries.filter((x) => x.status === s).length}</em></button>)}
      </div>
      <div className="inbox">
        <div className="card flush inbox-list">
          <div className="toolbar"><div className="search"><Search size={15} /><input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Search name, phone, ENQ no." /></div></div>
          {list.map((x) => (
            <button key={x.id} className={`inbox-row ${x.id === selId ? 'on' : ''} ${x.status === 'new' ? 'unread' : ''}`} onClick={() => setSp({ id: x.id })}>
              <div className="row between"><b>{x.customerName}</b><small className="muted">{timeAgo(x.createdAt)}</small></div>
              <div className="row between"><small className="mono muted">{x.number} · {x.items.length} items</small><StatusBadge value={x.status} /></div>
            </button>
          ))}
          {list.length === 0 && <p className="muted pad">No enquiries.</p>}
        </div>

        <div className="card inbox-detail">
          {!e ? <Empty icon={<Inbox size={36} />} title="Select an enquiry" /> : (
            <>
              <div className="row between wrap">
                <div><h2 className="mono" style={{ margin: 0 }}>{e.number}</h2><small className="muted">Received {fmtDate(e.createdAt, true)}</small></div>
                <div className="row gap">
                  <select value={e.status} onChange={async (ev) => { await api.setEnquiryStatus(e.id, ev.target.value as EnquiryStatus); toast(`${e.number} marked ${ev.target.value}`); }}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace('-', ' ')}</option>)}
                  </select>
                  {can('leads.manage', staff) && (() => {
                    const existing = db.leads.find((l) => l.enquiryId === e.id);
                    return existing
                      ? <button className="btn" onClick={() => navTo(`/admin/leads?id=${existing.id}`)}><Target size={15} />Open lead {existing.number}</button>
                      : <button className="btn" onClick={() => setNewLead(blankLead(staff.name, {
                          name: e.customerName, phone: e.phone, city: e.city, customerType: e.customerType, source: 'Website enquiry', enquiryType: 'Spare Parts', enquiryId: e.id,
                          requirement: `${e.number}: ${e.items.map((it) => `${it.name} (${it.sku}) × ${it.qty}`).join(', ')}${e.note ? ` — “${e.note}”` : ''}`,
                        }))}><Target size={15} />Add to Leads</button>;
                  })()}
                  {seePhones && <a className="btn wa" target="_blank" rel="noreferrer"
                    href={`https://wa.me/91${e.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hello ${e.customerName}, thank you for enquiry ${e.number} at ${db.settings.companyName}. `)}`}>
                    <MessageCircle size={15} />Reply on WhatsApp</a>}
                </div>
              </div>
              <div className="cust">
                <div><small>Customer</small><b>{e.customerName}</b></div>
                <div><small>Type</small><b>{e.customerType}</b></div>
                <div><small><Phone size={12} /> Phone</small><b>{seePhones ? e.phone : maskPhone(e.phone)}</b></div>
                <div><small><MapPin size={12} /> City</small><b>{e.city || '—'}</b></div>
              </div>
              {e.note && <div className="note">“{e.note}”</div>}
              <table className="tbl compact">
                <thead><tr><th>Part ID</th><th>Item</th><th className="num">Qty</th><th>Availability</th><th className="num">List price</th></tr></thead>
                <tbody>
                  {e.items.map((it) => {
                    const p = db.products.find((x) => x.id === it.productId);
                    return (
                      <tr key={it.productId}>
                        <td className="mono">{p ? <Link className="link" to={`/admin/products/${p.id}`}>{it.sku}</Link> : it.sku}</td>
                        <td>{it.name}</td><td className="num"><b>{it.qty}</b></td>
                        <td>{p ? <>{p.stockQty >= it.qty ? <span className="badge stock-ok">Can fulfil</span> : <span className="badge stock-out">Short by {it.qty - p.stockQty}</span>} <StockBadge p={p} /></> : <span className="muted">Item removed</span>}</td>
                        <td className="num">{p?.priceOnRequest ? 'On request' : inr(p?.sellingPrice)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="row end"><span className="muted">Indicative value (excl. on-request items):&nbsp;</span><b>{inr(est)}</b></div>
            </>
          )}
        </div>
      </div>
      {newLead && <LeadModal lead={newLead} onClose={() => setNewLead(null)} />}
    </div>
  );
}
