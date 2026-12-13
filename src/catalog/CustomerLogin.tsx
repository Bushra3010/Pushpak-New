import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, MessageCircle, ShieldCheck, MapPin, Clock, Phone, BadgeCheck, Truck, Wrench } from 'lucide-react';
import { CategoryCover, categoryLabel } from '../components/ApplianceArt';
import { api, useDB, customerAccessOk } from '../data/store';
import { waLink } from './SiteLayout';

export default function CustomerLogin() {
  const db = useDB();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr('');
    try { await api.customerLogin(phone, code); nav(loc.state?.from ?? '/catalogue', { replace: true }); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const demo = db.customers.filter(customerAccessOk).slice(0, 3);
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
        <span className="lock"><Lock size={22} /></span>
        <small className="eyebrow">PRIVATE CATALOGUE</small>
        <h2>Approved customers only</h2>
        <p className="muted">Enter your mobile number and the access code shared by {db.settings.companyName}.</p>
        <label className="field"><span>Mobile number</span><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" /></label>
        <label className="field"><span>Access code</span><input inputMode="numeric" className="mono" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" /></label>
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Checking…' : 'Open catalogue'}</button>
        <a className="btn wa block" href={waLink(db.settings.whatsapp, 'Hello Pushpak, please give me access to your parts catalogue.')} target="_blank" rel="noreferrer"><MessageCircle size={16} />Request access on WhatsApp</a>
        <ul className="c-points">
          <li><ShieldCheck size={15} />Your code works only with your mobile number</li>
          <li><ShieldCheck size={15} />Links shared with you open only for you</li>
        </ul>
        <div className="demo-users">
          <small className="muted">Demo customers — tap to fill:</small>
          {demo.map((c) => <button type="button" key={c.id} className="demo-user" onClick={() => { setPhone(c.phone); setCode(c.accessCode); }}><b>{c.name}</b><span>{c.phone} · code {c.accessCode}</span></button>)}
        </div>
      </form>
      </div>
    </div>
  );
}
