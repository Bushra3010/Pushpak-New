import { useState } from 'react';
import { useLocation, useNavigate, Link, Navigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { api, useStaff } from '../data/store';

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [err, setErr] = useState('');
  const me = useStaff();
  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) { setErr('Enter your user ID and password.'); return; }
    setBusy(true); setErr('');
    const t = setTimeout(() => setSlow(true), 4000);
    try { await api.staffLogin(email, password); nav(loc.state?.from ?? '/admin'); } catch (e) { setErr((e as Error).message); }
    clearTimeout(t); setSlow(false); setBusy(false);
  };
  if (me && !busy) return <Navigate to={loc.state?.from ?? '/admin'} replace />;
  return (
    <div className="login">
      <div className="login-art">
        <div className="brandmark lg light"><span className="logo-sq">P</span><div><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div></div>
        <h2>Inventory &amp; Catalogue ERP</h2>
        <ul>
          <li><ShieldCheck size={16} /> Super Admin, Admin &amp; Sub Admin roles</li>
          <li><ShieldCheck size={16} /> Item master with your own spec fields</li>
          <li><ShieldCheck size={16} /> Share items with your customers</li>
          <li><ShieldCheck size={16} /> Buying guides, enquiries &amp; stock ledger</li>
        </ul>
        <small>Since 2001 · Purasawalkam, Chennai</small>
      </div>
      <form className="login-card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <span className="lock"><Lock size={20} /></span>
        <h3>Staff sign in</h3>
        <label className="field"><span>User ID or email</span><input type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {slow && <p className="tiny muted center" role="status">The internet is slow. Still trying, please wait…</p>}
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="tiny muted center">Forgot your password? Ask the Admin to set a new one.</p>
        <Link to="/catalogue" className="tiny link center">Go to the website instead →</Link>
      </form>
    </div>
  );
}
