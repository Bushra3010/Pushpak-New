import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { signIn } from './AdminLayout';

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('admin@pushpak.demo');
  const [pw, setPw] = useState('demo1234');
  const [busy, setBusy] = useState(false);
  return (
    <div className="login">
      <div className="login-art">
        <div className="brandmark lg light"><span className="logo-sq">P</span><div><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div></div>
        <h2>Inventory &amp; Catalogue ERP</h2>
        <ul>
          <li><ShieldCheck size={16} /> Item master with auto Part IDs</li>
          <li><ShieldCheck size={16} /> Category-wise stock & reorder alerts</li>
          <li><ShieldCheck size={16} /> Product photos & full specifications</li>
          <li><ShieldCheck size={16} /> Customer enquiries from the catalogue</li>
        </ul>
        <small>Since 2001 · Purasawalkam, Chennai</small>
      </div>
      <form className="login-card" onSubmit={(e) => { e.preventDefault(); setBusy(true); setTimeout(() => { signIn(); nav(loc.state?.from ?? '/admin'); }, 400); }}>
        <span className="lock"><Lock size={20} /></span>
        <h3>Sign in to Admin</h3>
        <p className="muted">Demo login — any credentials work.</p>
        <label className="field"><span>Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link to="/catalogue" className="tiny link center">View public catalogue instead →</Link>
      </form>
    </div>
  );
}
