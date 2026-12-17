import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Phone, MessageCircle, Target, CalendarClock, FileCheck2, FileX2, Trash2, Clock, Download, Globe } from 'lucide-react';
import { useDB, api, can, useStaff, uid, isLeadOpen, leadAgeDays, followUpState, todayStr } from '../data/store';
import type { CustomerType, Lead, LeadSource, LeadStatus } from '../data/types';
import { Modal, Empty, useToast, inr, fmtDate, timeAgo } from '../components/ui';

export const LEAD_STATUS: Record<LeadStatus, string> = { new: 'New', follow_up: 'Following up', won: 'Closed · Won', lost: 'Closed · Lost' };
const SOURCES: LeadSource[] = ['WhatsApp', 'Phone call', 'Walk-in', 'Website enquiry', 'Website form', 'Website sign-up', 'Reference', 'Other'];
const TYPES: CustomerType[] = ['Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer'];

type Filter = 'open' | 'due' | 'noquote' | 'quoted' | 'won' | 'lost' | 'all';
export function leadFilters(leads: Lead[]) {
  const open = leads.filter(isLeadOpen);
  return {
    open, due: open.filter((l) => { const f = followUpState(l); return f === 'overdue' || f === 'today'; }),
    noquote: open.filter((l) => !l.quotationSent), quoted: open.filter((l) => l.quotationSent),
    won: leads.filter((l) => l.status === 'won'), lost: leads.filter((l) => l.status === 'lost'), all: leads,
  } satisfies Record<Filter, Lead[]>;
}
const FILTERS: { v: Filter; l: string }[] = [
  { v: 'open', l: 'Pending' }, { v: 'due', l: 'Follow-up due' }, { v: 'noquote', l: 'Quote not sent' }, { v: 'quoted', l: 'Quote sent' },
  { v: 'won', l: 'Won' }, { v: 'lost', l: 'Lost' }, { v: 'all', l: 'All' },
];

const digits = (p: string) => p.replace(/\D/g, '').slice(-10);
export const waTo = (phone: string, text = '') => `https://wa.me/91${digits(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const addDays = (n: number) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function FollowUpTag({ l }: { l: Lead }) {
  const f = followUpState(l);
  if (!f) return isLeadOpen(l) ? <span className="lt muted">No follow-up date</span> : null;
  return <span className={`lt fu-${f}`}><CalendarClock size={13} />{f === 'overdue' ? `Overdue · ${fmtDay(l.nextFollowUp!)}` : f === 'today' ? 'Follow up today' : `Follow up ${fmtDay(l.nextFollowUp!)}`}</span>;
}
export function AgeTag({ l }: { l: Lead }) {
  const d = leadAgeDays(l);
  const txt = isLeadOpen(l) ? (d === 0 ? 'Came in today' : `Pending ${d} day${d === 1 ? '' : 's'}`) : `Closed in ${d} day${d === 1 ? '' : 's'}`;
  return <span className={`lt ${isLeadOpen(l) && d >= 7 ? 'age-old' : isLeadOpen(l) && d >= 3 ? 'age-mid' : ''}`}><Clock size={13} />{txt}</span>;
}

export const blankLead = (by: string, x: Partial<Lead> = {}): Lead => ({
  id: uid('ld'), number: '', name: '', phone: '', city: '', customerType: 'Technician', source: 'WhatsApp', requirement: '', status: 'new',
  quotationSent: false, quoteAmount: null, quoteSentAt: null, nextFollowUp: addDays(1), assignedTo: by, lostReason: '', notes: [],
  createdAt: '', updatedAt: '', closedAt: null, createdBy: by, ...x,
});

export default function Leads() {
  const db = useDB();
  const staff = useStaff()!;
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [src, setSrc] = useState('');
  const [mine, setMine] = useState(false);
  const f = (sp.get('f') as Filter) || 'open';
  const [edit, setEdit] = useState<Lead | null>(null);
  const groups = leadFilters(db.leads);

  useEffect(() => {
    const id = sp.get('id');
    if (id === 'new') setEdit(blankLead(staff.name));
    else if (id) { const l = db.leads.find((x) => x.id === id); if (l) setEdit(l); }
  }, [sp.get('id')]); // eslint-disable-line

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const rows = groups[f].filter((l) => (!t || `${l.number} ${l.name} ${l.phone} ${l.city} ${l.requirement}`.toLowerCase().includes(t))
      && (!src || l.source === src) && (!mine || l.assignedTo === staff.name));
    const rank = (l: Lead) => ({ overdue: 0, today: 1, later: 3 } as const)[followUpState(l) ?? 'later'] ?? 2;
    return ['open', 'due', 'noquote', 'quoted'].includes(f)
      ? [...rows].sort((a, b) => rank(a) - rank(b) || +new Date(a.createdAt) - +new Date(b.createdAt))
      : [...rows].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [db.leads, f, q, src, mine]); // eslint-disable-line
  const newFromWeb = groups.open.filter((l) => l.createdBy === 'Website' && !l.assignedTo).length;

  const exportCsv = () => {
    const head = ['Lead no.', 'Name', 'Mobile', 'City', 'Customer type', 'Came from', 'Requirement', 'Status', 'Pending/closed in (days)', 'Next follow-up', 'Quotation sent', 'Quote amount', 'Handled by', 'Lost reason', 'Created', 'Closed', 'Last note'];
    const rows = list.map((l) => [l.number, l.name, l.phone, l.city, l.customerType, l.source, l.requirement, LEAD_STATUS[l.status], leadAgeDays(l), l.nextFollowUp ?? '',
      l.quotationSent ? 'Yes' : 'No', l.quoteAmount ?? '', l.assignedTo, l.lostReason, fmtDate(l.createdAt, true), l.closedAt ? fmtDate(l.closedAt, true) : '', l.notes[0]?.text ?? '']);
    const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    a.download = `pushpak-leads-${todayStr()}.csv`;
    a.click();
  };

  const close = () => { setEdit(null); if (sp.get('id')) { sp.delete('id'); setSp(sp, { replace: true }); } };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Leads</h1><p className="muted">Every WhatsApp, call and walk-in enquiry in one place — nothing gets missed.</p></div>
        <div className="row gap">
          <button className="btn" onClick={exportCsv} disabled={!list.length}><Download size={15} />Export</button>
          <button className="btn primary" onClick={() => setEdit(blankLead(staff.name))}><Plus size={15} />Add lead</button>
        </div>
      </div>

      {newFromWeb > 0 && (
        <button className="web-leads" onClick={() => { setSrc(''); setMine(false); setSp({ f: 'open' }); setQ(''); }}>
          <Globe size={18} /><span><b>{newFromWeb} new lead{newFromWeb === 1 ? '' : 's'} from the website</b> — not assigned to anyone yet. Open one to assign it.</span>
        </button>
      )}

      <div className="lead-stats">
        <button className={`ls ${f === 'open' ? 'on' : ''}`} onClick={() => setSp({ f: 'open' })}><Target size={18} /><b>{groups.open.length}</b><small>Pending</small></button>
        <button className={`ls warn ${f === 'due' ? 'on' : ''}`} onClick={() => setSp({ f: 'due' })}><CalendarClock size={18} /><b>{groups.due.length}</b><small>Follow-up due</small></button>
        <button className={`ls amber ${f === 'noquote' ? 'on' : ''}`} onClick={() => setSp({ f: 'noquote' })}><FileX2 size={18} /><b>{groups.noquote.length}</b><small>Quote not sent</small></button>
        <button className={`ls blue ${f === 'quoted' ? 'on' : ''}`} onClick={() => setSp({ f: 'quoted' })}><FileCheck2 size={18} /><b>{groups.quoted.length}</b><small>Quote sent</small></button>
      </div>

      <div className="tabs scroll">
        {FILTERS.map((x) => <button key={x.v} className={f === x.v ? 'on' : ''} onClick={() => setSp({ f: x.v })}>{x.l} <em>{groups[x.v].length}</em></button>)}
      </div>

      <div className="card flush">
        <div className="toolbar">
          <div className="search grow"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, mobile, LD no., requirement" /></div>
          <select value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Came from"><option value="">All sources</option>{SOURCES.map((x) => <option key={x}>{x}</option>)}</select>
          <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> My leads</label>
        </div>
        {list.length === 0 ? <Empty icon={<Target size={36} />} title="No leads here" text="Add every WhatsApp or phone enquiry as a lead so you can follow it up." /> : (
          <div className="lead-list">
            {list.map((l) => (
              <div key={l.id} className={`lead-row st-${l.status}`} onClick={() => setEdit(l)} role="button" tabIndex={0}>
                <div className="lr-main">
                  <div className="lr-top"><b>{l.name}</b><span className="mono muted tiny">{l.number}</span><span className={`badge lead-${l.status}`}>{LEAD_STATUS[l.status]}</span></div>
                  <p className="lr-req">{l.requirement}</p>
                  <div className="lr-tags">
                    <AgeTag l={l} />
                    <FollowUpTag l={l} />
                    {l.quotationSent ? <span className="lt q-yes"><FileCheck2 size={13} />Quote sent{l.quoteAmount ? ` · ${inr(l.quoteAmount)}` : ''}</span> : <span className="lt q-no"><FileX2 size={13} />Quote not sent</span>}
                    <span className="lt muted">{l.source} · {l.assignedTo || <i className="unassigned">Not assigned</i>}</span>
                  </div>
                </div>
                <div className="lr-act" onClick={(e) => e.stopPropagation()}>
                  <a className="icon-btn" href={`tel:${digits(l.phone)}`} title={`Call ${l.phone}`}><Phone size={16} /></a>
                  <a className="icon-btn wa-ic" href={waTo(l.phone, `Hello ${l.name}, this is ${db.settings.companyName} regarding your enquiry: ${l.requirement}`)} target="_blank" rel="noreferrer" title="WhatsApp"><MessageCircle size={16} /></a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {edit && <LeadModal lead={edit} onClose={close} />}
    </div>
  );
}

export function LeadModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const staff = useStaff();
  const isNew = !db.leads.some((x) => x.id === lead.id);
  const [l, setL] = useState<Lead>(lead);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const set = <K extends keyof Lead>(k: K, v: Lead[K]) => setL((x) => ({ ...x, [k]: v }));

  const save = async () => {
    if (!l.name.trim() || digits(l.phone).length < 10 || !l.requirement.trim()) { setErr('Name, 10-digit mobile and requirement are needed.'); return; }
    const rec = await api.saveLead({ ...l, name: l.name.trim(), status: l.status === 'new' && !isNew && note.trim() ? 'follow_up' : l.status }, note);
    toast(isNew ? `${rec.number} added` : `${rec.number} saved`);
    onClose();
  };

  return (
    <Modal open onClose={onClose} width={640} title={isNew ? 'Add lead' : <>{l.number} · {lead.name}</>}
      footer={<>
        {!isNew && can('products.delete', staff) && <button className="btn danger ghost" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm(`Delete ${l.number}?`)) { await api.deleteLead(l.id); toast('Lead deleted'); onClose(); } }}><Trash2 size={15} />Delete</button>}
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>{isNew ? 'Add lead' : 'Save'}</button>
      </>}>
      <div className="lead-form">
        {!isNew && <div className="lr-tags"><AgeTag l={lead} /><span className="lt muted">Added {fmtDate(lead.createdAt, true)} by {lead.createdBy}</span></div>}
        <div className="form-grid">
          <label className="field"><span>Customer name *</span><input value={l.name} onChange={(e) => set('name', e.target.value)} placeholder="Name or shop name" autoFocus={isNew} /></label>
          <label className="field"><span>Mobile *</span><input value={l.phone} inputMode="tel" onChange={(e) => set('phone', e.target.value)} placeholder="10-digit mobile" /></label>
          <label className="field"><span>Came from</span><select value={l.source} onChange={(e) => set('source', e.target.value as LeadSource)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field"><span>Customer type</span><select value={l.customerType} onChange={(e) => set('customerType', e.target.value as CustomerType)}>{TYPES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field span2"><span>Requirement * <small className="muted">(paste the WhatsApp message here)</small></span><textarea rows={3} value={l.requirement} onChange={(e) => set('requirement', e.target.value)} placeholder="e.g. Daikin 1.5 ton fan motor × 2" /></label>
          <label className="field"><span>City / area</span><input value={l.city} onChange={(e) => set('city', e.target.value)} /></label>
          <label className="field"><span>Handled by</span><select value={l.assignedTo} onChange={(e) => set('assignedTo', e.target.value)}><option value="">Not assigned</option>{db.staff.filter((s) => s.active).map((s) => <option key={s.id}>{s.name}</option>)}</select></label>
        </div>

        <div className="lead-box">
          <span className="lb-t">Status</span>
          <div className="seg wide">
            {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((s) => <button type="button" key={s} className={l.status === s ? 'on' : ''} onClick={() => set('status', s)}>{LEAD_STATUS[s]}</button>)}
          </div>
          {l.status === 'lost' && <label className="field"><span>Why lost?</span><input value={l.lostReason} onChange={(e) => set('lostReason', e.target.value)} placeholder="e.g. Price, not in stock, bought elsewhere" /></label>}
        </div>

        <div className="lead-box two">
          <div>
            <span className="lb-t">Quotation</span>
            <label className="check"><input type="checkbox" checked={l.quotationSent} onChange={(e) => set('quotationSent', e.target.checked)} /> Quotation sent{l.quotationSent && l.quoteSentAt ? <small className="muted"> · {fmtDate(l.quoteSentAt)}</small> : null}</label>
            {l.quotationSent && <label className="field"><span>Quote amount (₹)</span><input type="number" inputMode="numeric" value={l.quoteAmount ?? ''} onChange={(e) => set('quoteAmount', e.target.value ? +e.target.value : null)} /></label>}
          </div>
          {isLeadOpen(l) && <div>
            <span className="lb-t">Next follow-up</span>
            <input type="date" value={l.nextFollowUp ?? ''} min={isNew ? todayStr() : undefined} onChange={(e) => set('nextFollowUp', e.target.value || null)} />
            <div className="chips">
              {[['Today', 0], ['Tomorrow', 1], ['3 days', 3], ['1 week', 7]].map(([t, n]) => <button type="button" key={t} className={`chip ${l.nextFollowUp === addDays(+n) ? 'on' : ''}`} onClick={() => set('nextFollowUp', addDays(+n))}>{t}</button>)}
            </div>
          </div>}
        </div>

        <label className="field"><span>{isNew ? 'Note (optional)' : 'Add a follow-up note'}</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called, will confirm by evening" /></label>
        {l.notes.length > 0 && (
          <ul className="timeline">{l.notes.map((n) => <li key={n.id}><i /><div>{n.text}<small>{n.by} · {timeAgo(n.at)}</small></div></li>)}</ul>
        )}
        {err && <p className="err">{err}</p>}
      </div>
    </Modal>
  );
}
