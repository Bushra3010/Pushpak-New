import { useState } from 'react';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { api, useDB } from '../data/store';
import { Modal } from '../components/ui';
import { waLink } from './SiteLayout';

const TYPES = ['Individual / Home Customer', 'Technician', 'HVAC Contractor', 'Dealer / Retailer', 'Corporate / Commercial', 'Other'];
const NEEDS = ['Spare Parts', 'Air Conditioner (AC)', 'Service / Repair', 'Installation', 'Other Enquiry'];
const BLANK = { name: '', phone: '', city: '', customerType: TYPES[0], enquiryType: NEEDS[0], requirement: '' };

/** For visitors who are not approved customers yet: their requirement goes straight into the shop's Leads list. */
export function LeadFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const db = useDB();
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const close = () => { onClose(); if (done) { setDone(''); setF(BLANK); } };
  const send = async () => {
    setBusy(true); setErr('');
    try { const r = await api.submitLead(f); setDone(r.number); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={close} width={520} title={done ? 'Request received' : 'Tell us what you need'}
      footer={done ? <button className="btn primary" onClick={close}>Done</button> : <>
        <button className="btn" onClick={close}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send request'}</button></>}>
      {done ? (
        <div className="done">
          <CheckCircle2 size={44} />
          <h3>Thank you, {f.name.split(' ')[0]}!</h3>
          <p>Your request number is <b className="mono">{done}</b>. {db.settings.companyName} will call or WhatsApp you on {f.phone} soon.</p>
          <a className="btn wa" href={waLink(db.settings.whatsapp, `Hello Pushpak, my request number is ${done}. I need: ${f.requirement}`)} target="_blank" rel="noreferrer"><MessageCircle size={16} />Also message us on WhatsApp</a>
        </div>
      ) : (
        <div className="form-grid">
          <label className="field"><span>Your name *</span><input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Name or shop name" /></label>
          <label className="field"><span>Mobile *</span><input inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="10-digit mobile" /></label>
          <label className="field"><span>City / area</span><input value={f.city} onChange={(e) => set('city', e.target.value)} /></label>
          <label className="field"><span>You are a</span><select value={f.customerType} onChange={(e) => set('customerType', e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="field span2"><span>What are you looking for? *</span><select value={f.enquiryType} onChange={(e) => set('enquiryType', e.target.value)}>{NEEDS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="field span2"><span>Your requirement *</span><textarea rows={3} value={f.requirement} onChange={(e) => set('requirement', e.target.value)}
            placeholder={f.enquiryType === 'Air Conditioner (AC)' ? 'e.g. 1.5 ton inverter split AC, brand you prefer, how many' : f.enquiryType === 'Spare Parts' ? 'e.g. LG 1.5 ton split AC outdoor fan motor, model number if you have it' : 'Tell us the appliance, brand and what you need'} /></label>
          {err && <div className="alert err span2">{err}</div>}
          <p className="tiny muted span2">We use your number only to reply to this request.</p>
        </div>
      )}
    </Modal>
  );
}
