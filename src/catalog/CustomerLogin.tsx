import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Smartphone, MessageCircle, ShieldCheck, MapPin, Clock, Phone, BadgeCheck, Truck, Wrench, ClipboardList } from 'lucide-react';
import { CategoryCover, categoryLabel } from '../components/ApplianceArt';
import { api, useDB } from '../data/store';
import type { CustomerType } from '../data/types';
import { waLink } from './SiteLayout';
import { LeadFormModal } from './LeadForm';

export default function CustomerLogin() {
  const db = useDB();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<CustomerType>('Consumer');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const submit = async () => {
    setBusy(true); setErr('');
    try { await api.customerLogin(phone, name, type); nav(loc.state?.from ?? '/catalogue', { replace: true }); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="c-login">
      <div className="c-login-wrap">
      <aside className="c-login-art">
        <small className="eyebrow light">{db.settings.companyName.toUpperCase()}</small>
        <h1>Genuine spare parts for every appliance.</h1>
        <p>{db.settings.tagline || 'AC, refrigerator, washing machine and microwave spare parts in Chennai.'}</p>
        <div className="cla-tiles">
          {db.categories.filter((c) => c.active).slice(0, 4).map((c) => (
            <div key={c.id} className="cla-tile"><CategoryCover c={c} /><span>{categoryLabel(c)}</span></div>
          ))}
        </div>
        <ul className="cla-points">
          <li><BadgeCheck size={18} />Original & tested parts with full specifications</li>
          <li><Wrench size={18} />Retail, technician & wholesale pricing</li>
          <li><Truck size={18} />Quick pickup or delivery across Chennai</li>
        </ul>
        <div className="cla-shop">
          <span><MapPin size={15} />{db.settings.address}</span>
          <span><Clock size={15} />{db.settings.hours}</span>
          <span><Phone size={15} />{db.settings.phone}</span>
        </div>
      </aside>
      <form className="panel c-login-card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <span className="lock"><Smartphone size={22} /></span>
        <small className="eyebrow">PARTS CATALOGUE</small>
        <h2>Open the catalogue</h2>
        <p className="muted">Just your name and mobile number. No password, no code.</p>
        <label className="field"><span>Your name</span><input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name or shop name" /></label>
        <label className="field"><span>Mobile number</span><input inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" /></label>
        <label className="field"><span>You are a</span><select value={type} onChange={(e) => setType(e.target.value as CustomerType)}>{(['Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer'] as CustomerType[]).map((t) => <option key={t}>{t}</option>)}</select></label>
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Checking…' : 'Open catalogue'}</button>
        <a className="btn wa block" href={waLink(db.settings.whatsapp, 'Hello Pushpak, I need a spare part.')} target="_blank" rel="noreferrer"><MessageCircle size={16} />Chat with us on WhatsApp</a>
        <div className="new-cust">
          <b>Can't find your part?</b>
          <span>Tell us what you need. We will call you back with price and availability.</span>
          <button type="button" className="btn outline block" onClick={() => setLeadOpen(true)}><ClipboardList size={16} />Send your requirement</button>
        </div>
        <ul className="c-points">
          <li><ShieldCheck size={15} />Already a customer? Just enter the same mobile number</li>
          <li><ShieldCheck size={15} />We use your number only to reply to your enquiries</li>
        </ul>
      </form>
      </div>
      <LeadFormModal open={leadOpen} onClose={() => setLeadOpen(false)} />
    </div>
  );
}
