import { Copy, RefreshCw } from 'lucide-react';
import { Modal, useToast } from '../components/ui';

export type NewLogin = { name: string; login: string; password: string };

/** Easy to read out on the phone: no 0/O or 1/l/I. */
const makePassword = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => abc[n % abc.length]).join('');
};

export function PasswordField({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (v: string) => void }) {
  return (
    <div className="field span2"><span>{label}</span>
      <div className="row gap"><input className="grow" aria-label="Password" value={value} autoComplete="new-password" autoCapitalize="none" spellCheck={false} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="btn" onClick={() => onChange(makePassword())}><RefreshCw size={14} />Generate</button></div>
    </div>
  );
}

/** Shown once after a password was set, to hand over to the person. */
export function LoginDetails({ made, onClose }: { made: NewLogin; onClose: () => void }) {
  const toast = useToast();
  const copy = async () => {
    const text = `Pushpak login\n${location.origin}${location.pathname}#/admin/login\nUser ID: ${made.login}\nPassword: ${made.password}`;
    try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not copy. Please write it down.', 'warn'); }
  };
  return (
    <Modal open onClose={onClose} title={`Login for ${made.name}`} width={420}
      footer={<><button className="btn" onClick={onClose}>Done</button><button className="btn primary" onClick={copy}><Copy size={15} />Copy</button></>}>
      <p>User ID: <b className="mono">{made.login}</b></p>
      <p>Password: <b className="mono">{made.password}</b></p>
      <p className="tiny muted">Give this to them now. The password cannot be shown again, only changed.</p>
    </Modal>
  );
}
