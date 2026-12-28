import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Phone, MessageCircle, Target, CalendarClock, FileCheck2, FileX2, Trash2, Clock, Download, Globe, Paperclip, FileText, X, Trophy, Layers, EyeOff, Flag, ArrowRightLeft } from 'lucide-react';
import { useDB, api, can, useStaff, uid, isLeadOpen, leadAgeDays, followUpState, todayStr, LEAD_STATUS, canSeeLeadPhones, maskPhone, assigneeFor } from '../data/store';
import type { DB, EnquiryType, Lead, LeadFile, LeadPriority, LeadSource, LeadStatus } from '../data/types';
import { uploadLeadFile, leadFileUrls, removeLeadFiles, isImage, fileSize, LEAD_FILE_ACCEPT, LEAD_FILE_MAX_MB } from '../data/leadFiles';
import { Modal, Empty, useToast, inr, fmtDate, timeAgo } from '../components/ui';
import { PickOrAdd } from './PickOrAdd';

export { LEAD_STATUS };
const STATUSES = Object.keys(LEAD_STATUS) as LeadStatus[];
const SOURCES: LeadSource[] = ['WhatsApp', 'Phone call', 'Walk-in', 'Google Search / Maps', 'Instagram', 'Facebook', 'Website enquiry', 'Website form', 'Website sign-up', 'Reference', 'Other'];
export const LEAD_CATEGORIES = ['Individual / Home Customer', 'Technician', 'HVAC Contractor', 'Dealer / Retailer', 'Corporate / Commercial', 'Facility Management', 'Other'];
export const ENQUIRY_TYPES: EnquiryType[] = ['Spare Parts', 'Air Conditioner (AC)', 'Service / Repair', 'Installation', 'Other Enquiry'];
const PRODUCT_CATEGORIES = ['Air Conditioner', 'Refrigerator', 'Washing Machine', 'Microwave Oven', 'RO Water Purifier', 'Geyser', 'Kitchen Chimney', 'Commercial Refrigeration', 'Multiple Products', 'Other'];
/** The usual choices, then the ones staff added themselves (they live on the leads that use them). */
const usedOptions = (usual: string[], used: (string | undefined)[]) => [...new Set([...usual, ...used.filter((x): x is string => !!x).sort()])];
export const enquiryTypes = (d: DB) => usedOptions(ENQUIRY_TYPES, [...d.leads.map((x) => x.enquiryType), ...d.staff.flatMap((x) => x.leadTypes ?? [])]);
const PRIORITIES: LeadPriority[] = ['Normal', 'High', 'Urgent'];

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
  { v: 'open', l: 'Open' }, { v: 'due', l: 'Follow-ups due' }, { v: 'noquote', l: 'Quote not sent' }, { v: 'quoted', l: 'Quote sent' },
  { v: 'won', l: 'Won' }, { v: 'lost', l: 'Lost' }, { v: 'all', l: 'All leads' },
];

/** What was typed or pasted (+91 90591 71393, 090591-71393, ९०५९…) as plain digits without the country code. Extra digits stay visible, never cut off. */
const cleanMobile = (v: string) => {
  const d = v.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).replace(/\D/g, '').replace(/^0+/, '');
  return d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
};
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
  const txt = isLeadOpen(l) ? (d === 0 ? 'Came in today' : `Open ${d} day${d === 1 ? '' : 's'}`) : `Closed in ${d} day${d === 1 ? '' : 's'}`;
  return <span className={`lt ${isLeadOpen(l) && d >= 7 ? 'age-old' : isLeadOpen(l) && d >= 3 ? 'age-mid' : ''}`}><Clock size={13} />{txt}</span>;
}

export const blankLead = (by: string, x: Partial<Lead> = {}): Lead => ({
  id: uid('ld'), number: '', name: '', phone: '', city: '', customerType: '', source: 'WhatsApp', enquiryType: '', productCategory: '', requirement: '', status: 'new',
  quotationSent: false, quoteAmount: null, quoteSentAt: null, nextFollowUp: addDays(1), assignedTo: by, priority: 'Normal', remarks: '', files: [], lostReason: '', notes: [],
  createdAt: '', updatedAt: '', closedAt: null, createdBy: by, ...x,
});

export default function Leads() {
  const db = useDB();
  const staff = useStaff()!;
  const seePhones = canSeeLeadPhones(staff);
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [typ, setTyp] = useState('');
  const who = sp.get('who') ?? ''; // staff name, or '-' for unassigned
  const canTransfer = can('leads.transfer', staff);
  const toast = useToast();
  const [sel, setSel] = useState<string[]>([]);
  const [to, setTo] = useState('');
  const [moving, setMoving] = useState(false);
  const f = (sp.get('f') as Filter) || 'open';
  const [edit, setEdit] = useState<Lead | null>(null);
  const groups = leadFilters(db.leads);

  useEffect(() => {
    const id = sp.get('id');
    if (id === 'new') { if (canTransfer) setEdit(blankLead(staff.name)); }
    else if (id) { const l = db.leads.find((x) => x.id === id); if (l) setEdit(l); }
  }, [sp.get('id')]); // eslint-disable-line

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const rows = groups[f].filter((l) => (!t || `${l.number} ${l.name} ${seePhones ? l.phone : ''} ${l.city} ${l.requirement}`.toLowerCase().includes(t))
      && (!st || l.status === st) && (!typ || l.enquiryType === typ) && (!who || l.assignedTo === (who === '-' ? '' : who)));
    const rank = (l: Lead) => ({ overdue: 0, today: 1, later: 3 } as const)[followUpState(l) ?? 'later'] ?? 2;
    return ['open', 'due', 'noquote', 'quoted'].includes(f)
      ? [...rows].sort((a, b) => rank(a) - rank(b) || +new Date(a.createdAt) - +new Date(b.createdAt))
      : [...rows].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [db.leads, f, q, st, typ, who, seePhones]); // eslint-disable-line
  const newFromWeb = groups.open.filter((l) => l.createdBy === 'Website' && !l.assignedTo).length;
  const go = (v: Filter) => { setSt(''); setSp({ f: v, ...(who ? { who } : {}) }); };
  const people = [...new Set([...db.staff.filter((s) => s.active).map((s) => s.name), ...db.leads.map((l) => l.assignedTo)].filter(Boolean))];
  const picked = list.filter((l) => sel.includes(l.id)).map((l) => l.id); // never move a lead that is not on the screen
  const transfer = async () => {
    if (!to || moving) return;
    setMoving(true);
    try {
      const n = await api.transferLeads(picked, to === '-' ? '' : to);
      toast(to === '-' ? `${n} lead${n === 1 ? '' : 's'} unassigned` : `${n} lead${n === 1 ? '' : 's'} transferred to ${to}`);
      setSel([]); setTo('');
    } catch (e) { toast((e as Error).message, 'warn'); }
    setMoving(false);
  };

  const exportCsv = () => {
    const head = ['Lead no.', 'Customer / company', 'Mobile', 'Area / city', 'Customer category', 'Enquiry type', 'Product category', 'Requirement', 'Lead source', 'Status', 'Priority', 'Open/closed in (days)', 'Next follow-up', 'Quotation sent', 'Quote amount', 'Assigned to', 'Lost reason', 'Files', 'Internal remarks', 'Created', 'Closed', 'Last note'];
    const rows = list.map((l) => [l.number, l.name, seePhones ? l.phone : maskPhone(l.phone), l.city, l.customerType, l.enquiryType ?? '', l.productCategory ?? '', l.requirement, l.source, LEAD_STATUS[l.status], l.priority ?? 'Normal', leadAgeDays(l), l.nextFollowUp ?? '',
      l.quotationSent ? 'Yes' : 'No', l.quoteAmount ?? '', l.assignedTo, l.lostReason, l.files?.length ?? 0, l.remarks ?? '', fmtDate(l.createdAt, true), l.closedAt ? fmtDate(l.closedAt, true) : '', l.notes[0]?.text ?? '']);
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
        <div><h1>{canTransfer ? 'Lead management' : 'My leads'}</h1><p className="muted">{canTransfer ? 'Register enquiries, track progress and follow up.' : 'Leads given to you by the Admin.'}</p></div>
        <div className="row gap">
          <button className="btn" onClick={exportCsv} disabled={!list.length}><Download size={15} />Export</button>
          {canTransfer && <button className="btn primary" onClick={() => setEdit(blankLead(staff.name))}><Plus size={15} />New lead</button>}
        </div>
      </div>

      {canTransfer && newFromWeb > 0 && (
        <button className="web-leads" onClick={() => { setSt(''); setTyp(''); setSp({ f: 'open', who: '-' }); setQ(''); }}>
          <Globe size={18} /><span><b>{newFromWeb} new lead{newFromWeb === 1 ? '' : 's'} from the website</b> — not assigned to anyone yet. Tick them to transfer.</span>
        </button>
      )}

      <div className="lead-stats">
        <button className={`ls ${f === 'all' ? 'on' : ''}`} onClick={() => go('all')}><Layers size={18} /><b>{groups.all.length}</b><small>Total leads</small></button>
        <button className={`ls blue ${f === 'open' ? 'on' : ''}`} onClick={() => go('open')}><Target size={18} /><b>{groups.open.length}</b><small>Open leads</small></button>
        <button className={`ls warn ${f === 'due' ? 'on' : ''}`} onClick={() => go('due')}><CalendarClock size={18} /><b>{groups.due.length}</b><small>Follow-ups due</small></button>
        <button className={`ls green ${f === 'won' ? 'on' : ''}`} onClick={() => go('won')}><Trophy size={18} /><b>{groups.won.length}</b><small>Won leads</small></button>
      </div>

      <div className="tabs scroll">
        {FILTERS.map((x) => <button key={x.v} className={f === x.v ? 'on' : ''} onClick={() => go(x.v)}>{x.l} <em>{groups[x.v].length}</em></button>)}
      </div>

      <div className="card flush">
        <div className="toolbar">
          <div className="search grow"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={seePhones ? 'Search name, mobile, lead no., requirement' : 'Search name, lead no., requirement'} /></div>
          <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="Lead status"><option value="">All statuses</option>{STATUSES.map((x) => <option key={x} value={x}>{LEAD_STATUS[x]}</option>)}</select>
          <select value={typ} onChange={(e) => setTyp(e.target.value)} aria-label="Enquiry type"><option value="">All enquiry types</option>{enquiryTypes(db).map((x) => <option key={x}>{x}</option>)}</select>
          {canTransfer && <select value={who} onChange={(e) => { const v = e.target.value; if (v) sp.set('who', v); else sp.delete('who'); setSp(sp, { replace: true }); }} aria-label="Assigned to">
            <option value="">Everyone's leads</option><option value="-">Unassigned</option><option value={staff.name}>My leads</option>{people.filter((n) => n !== staff.name).map((n) => <option key={n}>{n}</option>)}</select>}
        </div>
        {canTransfer && picked.length > 0 && (
          <div className="bulkbar lead-move">
            <b>{picked.length} selected</b>
            <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Transfer to">
              <option value="">Transfer to…</option>
              {db.staff.filter((s) => s.active).sort((a, b) => +(b.role === 'user') - +(a.role === 'user')).map((s) => <option key={s.id} value={s.name}>{s.name}{s.role === 'user' ? '' : ' (staff)'}</option>)}
              <option value="-">Nobody (unassign)</option>
            </select>
            <button className="btn sm primary" disabled={!to || moving} onClick={transfer}><ArrowRightLeft size={14} />{moving ? 'Transferring…' : 'Transfer'}</button>
            <button className="btn sm" onClick={() => setSel([])}>Clear</button>
          </div>
        )}
        <div className="lead-count">{canTransfer && list.length > 0 && <input type="checkbox" aria-label="Select all leads shown" checked={picked.length === list.length} onChange={() => setSel(picked.length === list.length ? [] : list.map((l) => l.id))} />}<b>{FILTERS.find((x) => x.v === f)?.l}</b><span className="muted">{list.length} record{list.length === 1 ? '' : 's'}</span></div>
        {list.length === 0 ? <Empty icon={<Target size={36} />} title="No leads here" text={canTransfer ? 'Register every WhatsApp, phone or walk-in enquiry as a lead so you can follow it up.' : 'Leads show up here when the Admin transfers them to you.'} /> : (
          <div className="lead-list">
            {list.map((l) => (
              <div key={l.id} className={`lead-row st-${l.status}`} onClick={() => setEdit(l)} role="button" tabIndex={0}>
                {canTransfer && <input type="checkbox" className="lr-pick" aria-label={`Select ${l.number}`} checked={sel.includes(l.id)} onClick={(e) => e.stopPropagation()} onChange={() => setSel((x) => (x.includes(l.id) ? x.filter((i) => i !== l.id) : [...x, l.id]))} />}
                <div className="lr-main">
                  <div className="lr-top"><b>{l.name}</b><span className={`badge lead-${l.status}`}>{LEAD_STATUS[l.status]}</span>
                    {l.priority && l.priority !== 'Normal' && <span className={`lt pr-${l.priority.toLowerCase()}`}><Flag size={12} />{l.priority}</span>}</div>
                  <p className="lr-req">{l.requirement}</p>
                  <div className="lr-tags">
                    <span className="lt muted mono">{l.number}{l.city ? ` · ${l.city}` : ''}</span>
                    {l.enquiryType && <span className="lt">{l.enquiryType}</span>}
                    <AgeTag l={l} />
                    <FollowUpTag l={l} />
                    {l.quotationSent && <span className="lt q-yes"><FileCheck2 size={13} />Quote sent{l.quoteAmount ? ` · ${inr(l.quoteAmount)}` : ''}</span>}
                    {!!l.files?.length && <span className="lt"><Paperclip size={13} />{l.files.length}</span>}
                    <span className="lt muted">{l.source} · {l.assignedTo || <i className="unassigned">Unassigned</i>}</span>
                  </div>
                </div>
                {seePhones && (
                  <div className="lr-act" onClick={(e) => e.stopPropagation()}>
                    <a className="icon-btn" href={`tel:${digits(l.phone)}`} title={`Call ${l.phone}`}><Phone size={16} /></a>
                    <a className="icon-btn wa-ic" href={waTo(l.phone, `Hello ${l.name}, this is ${db.settings.companyName} regarding your enquiry: ${l.requirement}`)} target="_blank" rel="noreferrer" title="WhatsApp"><MessageCircle size={16} /></a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {edit && <LeadModal key={edit.id} lead={edit} onClose={close} />}
    </div>
  );
}

/** Photos and documents on a lead: add (choose, take a photo, or paste), open, remove. */
function LeadFiles({ files, busy, onAdd, onRemove }: { files: LeadFile[]; busy: boolean; onAdd: (f: File[]) => void; onRemove: (f: LeadFile) => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    const need = files.filter((f) => !asked.current.has(f.id));
    if (!need.length) return;
    need.forEach((f) => asked.current.add(f.id));
    leadFileUrls(need).then((u) => setUrls((x) => ({ ...x, ...u })));
  }, [files]);
  return (
    <div className="field span2">
      <span>Photos &amp; documents <small className="muted">(photo of the part, name plate, bill, quotation, PDF…)</small></span>
      <div className="lead-files">
        {files.map((f) => (
          <div key={f.id} className="lf">
            <a href={urls[f.id]} target="_blank" rel="noreferrer" title={`Open ${f.name}`} onClick={(e) => { if (!urls[f.id]) e.preventDefault(); }}>
              {isImage(f) && urls[f.id] ? <img src={urls[f.id]} alt={f.name} /> : <span className="lf-doc"><FileText size={22} /></span>}
              <span className="lf-name">{f.name}</span>
              <small className="muted">{fileSize(f.size)}</small>
            </a>
            <button type="button" className="lf-x" onClick={() => onRemove(f)} aria-label={`Remove ${f.name}`}><X size={13} /></button>
          </div>
        ))}
        <label className={`lf add ${busy ? 'busy' : ''}`}>
          <Paperclip size={20} /><b>{busy ? 'Uploading…' : 'Add photo / document'}</b>
          <input type="file" hidden multiple accept={LEAD_FILE_ACCEPT} disabled={busy} onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) onAdd(fs); }} />
        </label>
      </div>
      <small className="hint">Images, PDF, Word or Excel, up to {LEAD_FILE_MAX_MB} MB each. You can also paste a copied screenshot here (Ctrl + V).</small>
    </div>
  );
}

export function LeadModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const staff = useStaff();
  const isNew = !db.leads.some((x) => x.id === lead.id);
  const hidePhone = !canSeeLeadPhones(staff) && !isNew; // this person may enter a number on a new lead, but not read saved ones
  const [l, setL] = useState<Lead>(lead);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [autoAssign, setAutoAssign] = useState(isNew);
  const added = useRef<LeadFile[]>([]); // uploaded while this window is open
  const removed = useRef<LeadFile[]>([]); // taken off, deleted from storage when saved
  const set = <K extends keyof Lead>(k: K, v: Lead[K]) => setL((x) => ({ ...x, [k]: v }));
  const files = l.files ?? [];
  const mobile = cleanMobile(l.phone);
  const canAdd = can('leads.transfer', staff);

  // same mobile already known → offer the saved details
  const known = useMemo(() => {
    const d = digits(l.phone);
    if (hidePhone || d.length < 10 || l.phone.replace(/\D/g, '').length < 10) return null;
    const earlier = db.leads.filter((x) => x.id !== l.id && digits(x.phone) === d);
    const cust = db.customers.find((c) => digits(c.phone) === d);
    const src = earlier[0] ?? (cust && { name: cust.name, city: cust.city, customerType: '' });
    return src ? { name: src.name, city: src.city, customerType: src.customerType, count: earlier.length, open: earlier.filter(isLeadOpen).length } : null;
  }, [l.phone, db.leads, db.customers]); // eslint-disable-line
  useEffect(() => {
    if (isNew && known) setL((x) => ({ ...x, name: x.name || known.name, city: x.city || known.city, customerType: x.customerType || known.customerType }));
  }, [known?.name]); // eslint-disable-line

  const setType = (t: EnquiryType | '') => setL((x) => {
    const who = autoAssign ? assigneeFor(db, t) : '';
    return { ...x, enquiryType: t, assignedTo: who || x.assignedTo };
  });
  const setStatus = (s: LeadStatus) => setL((x) => ({ ...x, status: s, quotationSent: x.quotationSent || s === 'quoted' || s === 'awaiting' }));
  const setQuoted = (on: boolean) => setL((x) => ({ ...x, quotationSent: on, status: on && ['new', 'contacted', 'confirmed'].includes(x.status) ? 'quoted' : x.status }));

  const addFiles = async (list: File[]) => {
    setBusy(true); setErr('');
    for (const f of list) {
      try {
        const rec = await uploadLeadFile(l.id, f, staff?.name ?? 'Admin');
        added.current.push(rec);
        setL((x) => ({ ...x, files: [...(x.files ?? []), rec] }));
      } catch (e) { setErr((e as Error).message); break; }
    }
    setBusy(false);
  };
  const removeFile = (f: LeadFile) => {
    if (added.current.includes(f)) { added.current = added.current.filter((x) => x !== f); removeLeadFiles([f]); } else removed.current.push(f);
    setL((x) => ({ ...x, files: (x.files ?? []).filter((y) => y.id !== f.id) }));
  };
  const onPaste = (e: ClipboardEvent) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); addFiles(fs); } };
  const cancel = () => { removeLeadFiles(added.current); onClose(); }; // nothing was saved: do not leave stray uploads behind

  const save = async () => {
    if (busy) return;
    if (!hidePhone && mobile.length !== 10) { setErr(`The mobile number must have 10 digits. This one has ${mobile.length}.`); return; }
    if (!l.name.trim()) { setErr('Enter the customer / company name.'); return; }
    if (!l.enquiryType) { setErr('Choose the enquiry type.'); return; }
    if (!l.requirement.trim()) { setErr('Write the customer requirement.'); return; }
    const status = l.status === 'new' && !isNew && note.trim() ? 'contacted' : l.status;
    const rec = await api.saveLead({ ...l, name: l.name.trim(), phone: hidePhone ? l.phone : mobile, status }, note);
    removeLeadFiles(removed.current);
    toast(isNew ? `${rec.number} added${rec.assignedTo ? ` · assigned to ${rec.assignedTo}` : ''}` : `${rec.number} saved`);
    onClose();
  };
  const del = async () => {
    if (!confirm(`Delete ${l.number}${files.length ? ` and its ${files.length} file(s)` : ''}?`)) return;
    await api.deleteLead(l.id);
    removeLeadFiles([...(lead.files ?? []), ...added.current]);
    toast('Lead deleted'); onClose();
  };
  const people = db.staff.filter((s) => s.active);

  return (
    <Modal open onClose={cancel} width={680} title={isNew ? <>New lead <small className="modal-sub">Quick entry · Required fields marked *</small></> : <>Lead details <small className="modal-sub mono">{l.number}</small></>}
      footer={<>
        {!isNew && can('products.delete', staff) && <button className="btn danger ghost" style={{ marginRight: 'auto' }} onClick={del}><Trash2 size={15} />Delete</button>}
        {isNew && <span className="tiny muted" style={{ marginRight: 'auto' }}>New leads automatically start as New.</span>}
        <button className="btn" onClick={cancel}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={save}>{isNew ? 'Save lead' : 'Save changes'}</button>
      </>}>
      <div className="lead-form" onPaste={onPaste}>
        {!isNew && <div className="lr-tags"><span className={`badge lead-${lead.status}`}>{LEAD_STATUS[lead.status]}</span><AgeTag l={lead} /><span className="lt muted">Added {fmtDate(lead.createdAt, true)} by {lead.createdBy}</span></div>}

        <section className="lead-sec">
          <h4>Customer details</h4>
          <div className="form-grid">
            <label className="field span2"><span>Mobile number *</span>
              {hidePhone
                ? <div className="phone-in hidden"><EyeOff size={15} /><b>{maskPhone(l.phone)}</b><small className="muted">Mobile numbers are hidden for your login</small></div>
                : <div className="phone-in"><i>+91</i><input value={mobile} inputMode="tel" autoFocus={isNew} onChange={(e) => set('phone', cleanMobile(e.target.value))} placeholder="10-digit mobile number" />
                    {!isNew && digits(l.phone).length === 10 && <>
                      <a className="icon-btn" href={`tel:${digits(l.phone)}`} title="Call"><Phone size={16} /></a>
                      <a className="icon-btn wa-ic" href={waTo(l.phone, `Hello ${l.name}, this is ${db.settings.companyName} regarding your enquiry: ${l.requirement}`)} target="_blank" rel="noreferrer" title="WhatsApp"><MessageCircle size={16} /></a></>}
                  </div>}
              {!hidePhone && mobile.length > 0 && mobile.length !== 10 && <small className={mobile.length > 10 ? 'err' : 'hint'}>{mobile.length > 10 ? `${mobile.length} digits, a mobile number has 10. Please check.` : `${mobile.length} of 10 digits`}</small>}
              {known && <small className="hint known">Existing customer: <b>{known.name}</b>{known.count ? ` · ${known.count} earlier lead${known.count === 1 ? '' : 's'}${known.open ? ` (${known.open} still open)` : ''}` : ' · has catalogue access'}</small>}
            </label>
            <label className="field span2"><span>Customer / company name *</span><input value={l.name} onChange={(e) => set('name', e.target.value)} placeholder="Enter full name" /></label>
            <PickOrAdd label="Customer category" value={l.customerType} options={usedOptions(LEAD_CATEGORIES, db.leads.map((x) => x.customerType))} canAdd={canAdd} onChange={(v) => set('customerType', v)} />
            <label className="field"><span>Area / city</span><input value={l.city} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Kilpauk" /></label>
          </div>
        </section>

        <section className="lead-sec">
          <h4>Enquiry details</h4>
          <div className="form-grid">
            <PickOrAdd label="Enquiry type *" value={l.enquiryType ?? ''} options={enquiryTypes(db)} canAdd={canAdd} onChange={setType} />
            <PickOrAdd label="Product category" value={l.productCategory ?? ''} options={usedOptions(PRODUCT_CATEGORIES, db.leads.map((x) => x.productCategory))} canAdd={canAdd} onChange={(v) => set('productCategory', v)} />
            <label className="field span2"><span>Customer requirement *</span><textarea rows={3} value={l.requirement} onChange={(e) => set('requirement', e.target.value)} placeholder="What does the customer need? Paste the WhatsApp message here." /></label>
            <LeadFiles files={files} busy={busy} onAdd={addFiles} onRemove={removeFile} />
            <label className="field"><span>Lead source *</span><select value={l.source} onChange={(e) => set('source', e.target.value as LeadSource)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
          </div>
        </section>

        <section className="lead-sec">
          <h4>Assignment &amp; follow-up</h4>
          <div className="form-grid">
            <label className="field"><span>Assigned to</span><select value={l.assignedTo} disabled={!can('leads.transfer', staff)} onChange={(e) => { setAutoAssign(false); set('assignedTo', e.target.value); }}>
              <option value="">Unassigned</option>{[...new Set([...people.map((s) => s.name), l.assignedTo].filter(Boolean))].map((n) => <option key={n}>{n}</option>)}</select>
              {isNew && autoAssign && l.enquiryType && assigneeFor(db, l.enquiryType) === l.assignedTo && <small className="hint">{l.enquiryType} leads go to {l.assignedTo}. You can change it.</small>}
            </label>
            {isLeadOpen(l) && <div className="field"><span>Next follow-up</span>
              <input type="date" value={l.nextFollowUp ?? ''} min={isNew ? todayStr() : undefined} onChange={(e) => set('nextFollowUp', e.target.value || null)} />
              <div className="chips">
                {[['Today', 0], ['Tomorrow', 1], ['3 days', 3], ['1 week', 7]].map(([t, n]) => <button type="button" key={t} className={`chip ${l.nextFollowUp === addDays(+n) ? 'on' : ''}`} onClick={() => set('nextFollowUp', addDays(+n))}>{t}</button>)}
                <button type="button" className="chip" onClick={() => set('nextFollowUp', null)}>Clear</button>
              </div>
            </div>}
          </div>
        </section>

        <details className="lead-sec more" open={!isNew && (!!l.remarks || (l.priority ?? 'Normal') !== 'Normal')}>
          <summary><h4>Additional details</h4></summary>
          <div className="form-grid">
            <label className="field"><span>Priority</span><select value={l.priority ?? 'Normal'} onChange={(e) => set('priority', e.target.value as LeadPriority)}>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="field span2"><span>Internal remarks</span><textarea rows={2} value={l.remarks ?? ''} onChange={(e) => set('remarks', e.target.value)} placeholder="Only staff see this" /></label>
          </div>
        </details>

        {!isNew && (
          <section className="lead-sec">
            <h4>Lead progress</h4>
            <div className="form-grid">
              <label className="field"><span>Lead status</span><select value={l.status} onChange={(e) => setStatus(e.target.value as LeadStatus)}>{STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS[s]}</option>)}</select></label>
              <div className="field"><span>Quotation</span>
                <label className="check"><input type="checkbox" checked={l.quotationSent} onChange={(e) => setQuoted(e.target.checked)} /> Quotation sent{l.quotationSent && l.quoteSentAt ? <small className="muted"> · {fmtDate(l.quoteSentAt)}</small> : null}</label>
              </div>
              {l.quotationSent && <label className="field"><span>Quote amount (₹)</span><input type="number" inputMode="numeric" value={l.quoteAmount ?? ''} onChange={(e) => set('quoteAmount', e.target.value ? +e.target.value : null)} /></label>}
              {l.status === 'lost' && <label className="field"><span>Why lost?</span><input value={l.lostReason} onChange={(e) => set('lostReason', e.target.value)} placeholder="e.g. Price, not in stock, bought elsewhere" /></label>}
              <label className="field span2"><span>Activity note</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called, will confirm by evening" /></label>
            </div>
            {l.notes.length > 0 && <>
              <span className="lb-t">Activity history</span>
              <ul className="timeline">{l.notes.map((n) => <li key={n.id}><i /><div>{n.text}<small>{n.by} · {timeAgo(n.at)}</small></div></li>)}</ul>
            </>}
          </section>
        )}
        {isNew && <label className="field"><span>Note (optional)</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer wants it by Friday" /></label>}
        {err && <p className="alert err">{err}</p>}
      </div>
    </Modal>
  );
}
