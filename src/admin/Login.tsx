import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { api, useDB, ROLE_LABEL } from '../data/store';

export default function Login() {
  const db = useDB();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('owner@pushpak.demo');
  const [pin, setPin] = useState('1111');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true); setErr('');
    try { await api.staffLogin(email, pin); nav(loc.state?.from ?? '/admin'); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="login">
      <div className="login-art">
        <div className="brandmark lg light"><span className="logo-sq">P</span><div><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div></div>
        <h2>Inventory &amp; Catalogue ERP</h2>
        <ul>
          <li><ShieldCheck size={16} /> Super Admin, Admin &amp; Sub Admin roles</li>
          <li><ShieldCheck size={16} /> Item master with your own spec fields</li>
          <li><ShieldCheck size={16} /> Share items only with approved customers</li>
          <li><ShieldCheck size={16} /> Buying guides, enquiries &amp; stock ledger</li>
        </ul>
        <small>Since 2001 · Purasawalkam, Chennai</small>
      </div>
      <form className="login-card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <span className="lock"><Lock size={20} /></span>
        <h3>Staff sign in</h3>
        <label className="field"><span>Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>PIN</span><input type="password" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="demo-users">
          <small className="muted">Demo accounts — tap to fill:</small>
          {db.staff.filter((s) => s.active).map((s) => (
            <button type="button" key={s.id} className="demo-user" onClick={() => { setEmail(s.email); setPin(s.pin); }}>
              <b>{ROLE_LABEL[s.role]}</b><span>{s.email} · PIN {s.pin}</span>
            </button>
          ))}
        </div>
        <Link to="/catalogue" className="tiny link center">Go to the website instead →</Link>
      </form>
    </div>
  );
}
