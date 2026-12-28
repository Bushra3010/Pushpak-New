import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, Eye, EyeOff } from 'lucide-react';
import { useDB, api, uid, useStaff, ROLE_LABEL, ROLE_PERMS, PERM_LABEL, type Perm } from '../data/store';
import type { EnquiryType, Role, StaffUser } from '../data/types';
import { enquiryTypes } from './Leads';
import { canSeeLeadPhones } from '../data/store';
import { Modal, useToast, timeAgo } from '../components/ui';
import { LoginDetails, PasswordField, type NewLogin } from './LoginDetails';

const ROLES: Role[] = ['super_admin', 'admin', 'sub_admin'];

export default function Staff() {
  const db = useDB();
  const me = useStaff()!;
  const toast = useToast();
  const [edit, setEditRow] = useState<StaffUser | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [made, setMade] = useState<NewLogin | null>(null);
  const [logins, setLogins] = useState<string[] | null>(null);
  const checkLogins = () => { api.staffWithLogin().then(setLogins, () => {}); };
  useEffect(checkLogins, []);
  const setEdit = (s: StaffUser | null) => { if (s?.id !== edit?.id) { setPassword(''); setErr(''); } setEditRow(s); };
  // a login belongs to the email: with a new email a new password is needed
  const hasLogin = !!edit && !!logins?.includes(edit.id) && db.staff.find((s) => s.id === edit.id)?.email.toLowerCase() === edit.email.trim().toLowerCase();
  const supers = db.staff.filter((s) => s.role === 'super_admin' && s.active).length;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Staff &amp; Roles</h1><p className="muted">Who can sign in to the admin panel and what each role can do. People who should see only their own leads are on the Users page.</p></div>
        <button className="btn primary" onClick={() => setEdit({ id: uid('st'), name: '', email: '', phone: '', role: 'sub_admin', active: true, lastLoginAt: null, createdAt: new Date().toISOString() })}><Plus size={15} />Add staff</button>
      </div>

      <div className="card flush">
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Gets leads for</th><th>Lead mobiles</th><th>Status</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {db.staff.filter((s) => s.role !== 'user').map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b>{s.id === me.id && <small className="muted">You</small>}</td>
                <td>{s.email}</td><td>{s.phone}</td>
                <td><span className={`role-pill r-${s.role}`}>{ROLE_LABEL[s.role]}</span></td>
                <td>{s.leadTypes?.length ? s.leadTypes.join(', ') : <span className="muted">—</span>}</td>
                <td>{canSeeLeadPhones(s) ? <span className="lt q-yes"><Eye size={13} />Can see</span> : <span className="lt q-no"><EyeOff size={13} />Hidden</span>}</td>
                <td>{s.active ? <span className="badge st-active">active</span> : <span className="badge st-archived">disabled</span>}{logins && !logins.includes(s.id) && <small className="red">No password yet</small>}</td>
                <td className="muted">{s.lastLoginAt ? timeAgo(s.lastLoginAt) : 'Never'}</td>
                <td className="actions">
                  <button className="icon-btn" onClick={() => setEdit({ ...s })}><Pencil size={15} /></button>
                  <button className="icon-btn danger" disabled={s.id === me.id} title={s.id === me.id ? 'You cannot remove yourself' : 'Remove'}
                    onClick={async () => { await api.deleteStaff(s.id); toast(`${s.name} removed`); }}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <section className="card">
        <div className="card-head"><h3>Role permissions</h3><span className="tiny muted">Fixed for the demo — can be made editable later</span></div>
        <table className="tbl compact perm-tbl">
          <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r} className="center-c">{ROLE_LABEL[r]}</th>)}</tr></thead>
          <tbody>
            {(Object.keys(PERM_LABEL) as Perm[]).map((p) => (
              <tr key={p}><td>{PERM_LABEL[p]}</td>
                {ROLES.map((r) => <td key={r} className="center-c">{ROLE_PERMS[r].includes(p) ? <Check size={16} className="green" /> : <X size={16} className="muted" />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.name ? `Edit · ${edit.name}` : 'Add staff'} width={520}
          footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn primary" disabled={busy} onClick={async () => {
              if (!edit.name.trim() || !/^\S+@\S+\.\S+$/.test(edit.email.trim())) { toast('Name and a valid email are required', 'warn'); return; }
              if (db.staff.some((x) => x.id !== edit.id && x.email.toLowerCase() === edit.email.toLowerCase())) { toast('Email already used', 'warn'); return; }
              const old = db.staff.find((x) => x.id === edit.id);
              if (old?.role === 'super_admin' && supers <= 1 && (edit.role !== 'super_admin' || !edit.active)) { toast('Keep at least one active Super Admin', 'warn'); return; }
              if (password && password.length < 8) { setErr('The password must have at least 8 characters.'); return; }
              setBusy(true); setErr('');
              const rec = { ...edit, name: edit.name.trim(), email: edit.email.trim().toLowerCase() };
              try {
                await api.saveStaff(rec);
                if (password) { await api.setStaffPassword(rec.id, password); setMade({ name: rec.name, login: rec.email, password }); }
                toast('Staff saved'); setEdit(null); checkLogins();
              } catch (e) { setErr((e as Error).message); }
              setBusy(false);
            }}>{busy ? 'Saving…' : 'Save'}</button></>}>
          <div className="form-grid">
            <label className="field span2"><span>Full name</span><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <label className="field"><span>Email (login)</span><input value={edit.email} disabled={edit.id === me.id} autoCapitalize="none" onChange={(e) => setEdit({ ...edit, email: e.target.value })} />{edit.id === me.id && <small className="hint">You cannot change your own login email.</small>}</label>
            <label className="field"><span>Phone</span><input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></label>
            <label className="field"><span>Role</span><select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
            <PasswordField label={hasLogin ? 'New password' : 'Password'} value={password} placeholder={hasLogin ? 'Leave empty to keep the old one' : 'At least 8 characters'} onChange={setPassword} />
            <label className="check span2"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Account active</label>
          </div>
          <div className="lead-box" style={{ margin: '14px 0' }}>
            <span className="lb-t">Leads</span>
            <div className="field"><span>Gets new leads for</span>
              <div className="chips">
                {enquiryTypes(db).map((t) => { const on = edit.leadTypes?.includes(t) ?? false; return (
                  <button type="button" key={t} className={`chip ${on ? 'on' : ''}`}
                    onClick={() => setEdit({ ...edit, leadTypes: on ? edit.leadTypes!.filter((x) => x !== t) : [...(edit.leadTypes ?? []), t] as EnquiryType[] })}>{t}</button>); })}
              </div>
              <small className="hint">A new lead of a ticked type is assigned to this person automatically (it can still be changed on the lead). If two people have the same type, the one with fewer open leads gets it.</small>
            </div>
            <label className="check"><input type="checkbox" disabled={edit.role === 'super_admin'} checked={edit.role === 'super_admin' || edit.seeLeadPhones !== false}
              onChange={(e) => setEdit({ ...edit, seeLeadPhones: e.target.checked })} /> Can see customer mobile numbers on leads and enquiries</label>
            {edit.role === 'super_admin' ? <small className="hint">A Super Admin always sees mobile numbers.</small>
              : edit.seeLeadPhones === false && <small className="hint">This person sees only the last 4 digits and cannot call or WhatsApp from the lead. They can still type the number when adding a new lead.</small>}
          </div>
          {err && <p className="alert err">{err}</p>}
          <p className="tiny muted">{ROLE_LABEL[edit.role]} can: {ROLE_PERMS[edit.role].map((p) => PERM_LABEL[p]).join(' · ')}</p>
        </Modal>
      )}
      {made && <LoginDetails made={made} onClose={() => setMade(null)} />}
    </div>
  );
}
