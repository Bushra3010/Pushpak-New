import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Users as UsersIcon } from 'lucide-react';
import { useDB, api, isLeadOpen, loginId, USER_ID_RE } from '../data/store';
import type { StaffUser } from '../data/types';
import { Modal, Empty, useToast } from '../components/ui';
import { LoginDetails, PasswordField, type NewLogin } from './LoginDetails';

type Draft = { id: string; name: string; login: string; phone: string; active: boolean; password: string };
const blank: Draft = { id: '', name: '', login: '', phone: '', active: true, password: '' };

/** People who only work on the leads given to them. The Admin makes their ID and password here. */
export default function Users() {
  const db = useDB();
  const toast = useToast();
  const [edit, setEdit] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [made, setMade] = useState<NewLogin | null>(null);
  const users = db.staff.filter((s) => s.role === 'user');
  const leadsOf = (u: StaffUser) => db.leads.filter((l) => l.assignedTo === u.name);

  const open = (d: Draft) => { setErr(''); setEdit(d); };
  const save = async () => {
    if (!edit || busy) return;
    if (edit.name.trim().length < 2) { setErr('Enter the name.'); return; }
    if (!edit.id && !USER_ID_RE.test(edit.login.trim())) { setErr('User ID: 3 to 30 letters or numbers, no spaces (dot, dash and underscore are fine).'); return; }
    if ((!edit.id || edit.password) && edit.password.length < 8) { setErr('The password must have at least 8 characters.'); return; }
    setBusy(true); setErr('');
    try {
      const u = await api.saveUser(edit, edit.password);
      if (edit.password) setMade({ name: u.name, login: loginId(u.email), password: edit.password });
      toast(edit.id ? 'User saved' : 'User created');
      setEdit(null);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const remove = async (u: StaffUser) => {
    const n = leadsOf(u).length;
    if (!confirm(`Remove ${u.name}? They will not be able to sign in any more.${n ? ` Their ${n} lead${n === 1 ? '' : 's'} will become unassigned.` : ''}`)) return;
    try { await api.deleteUser(u.id); toast(`${u.name} removed`); } catch (e) { toast((e as Error).message, 'warn'); }
  };
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Users</h1><p className="muted">A user signs in with their ID and password and sees only the leads transferred to them.</p></div>
        <button className="btn primary" onClick={() => open(blank)}><Plus size={15} />Create user</button>
      </div>

      <div className="card flush">
        {users.length === 0 ? <Empty icon={<UsersIcon size={36} />} title="No users yet" text="Create a user, then open Leads, tick the leads and transfer them." /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Name</th><th>User ID</th><th>Phone</th><th className="num">Open leads</th><th className="num">All leads</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => { const ls = leadsOf(u); return (
                <tr key={u.id}>
                  <td><b>{u.name}</b></td><td className="mono">{loginId(u.email)}</td><td>{u.phone || <span className="muted">—</span>}</td>
                  <td className="num">{ls.filter(isLeadOpen).length}</td>
                  <td className="num"><Link className="link" to={`/admin/leads?f=all&who=${encodeURIComponent(u.name)}`}>{ls.length}</Link></td>
                  <td>{u.active ? <span className="badge st-active">active</span> : <span className="badge st-archived">disabled</span>}</td>
                  <td className="actions">
                    <button className="icon-btn" title="Edit or change password" onClick={() => open({ id: u.id, name: u.name, login: loginId(u.email), phone: u.phone, active: u.active, password: '' })}><Pencil size={15} /></button>
                    <button className="icon-btn danger" title="Remove" onClick={() => remove(u)}><Trash2 size={15} /></button>
                  </td>
                </tr>); })}
            </tbody>
          </table></div>
        )}
      </div>

      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? 'Edit user' : 'Create user'} width={480}
          footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : edit.id ? 'Save' : 'Create user'}</button></>}>
          <div className="form-grid">
            <label className="field"><span>Name *</span><input value={edit.name} autoFocus onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <label className="field"><span>Phone</span><input value={edit.phone} inputMode="tel" onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></label>
            <label className="field span2"><span>User ID *</span><input value={edit.login} disabled={!!edit.id} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="e.g. rahul" onChange={(e) => setEdit({ ...edit, login: e.target.value })} />
              {edit.id && <small className="hint">The user ID cannot be changed.</small>}</label>
            <PasswordField label={edit.id ? 'New password' : 'Password *'} value={edit.password} placeholder={edit.id ? 'Leave empty to keep the old one' : 'At least 8 characters'} onChange={(v) => setEdit({ ...edit, password: v })} />
            <label className="check span2"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Can sign in</label>
          </div>
          {err && <p className="alert err">{err}</p>}
        </Modal>
      )}

      {made && <LoginDetails made={made} onClose={() => setMade(null)} />}
    </div>
  );
}
