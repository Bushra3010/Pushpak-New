import { useEffect, useState } from 'react';
import { Copy, MessageCircle, Lock, Search } from 'lucide-react';
import { useDB, api, shareUrl, customerAccessOk } from '../data/store';
import type { Share, ShareScope } from '../data/types';
import { Modal, useToast } from '../components/ui';

export type SharePreset = { scope: ShareScope; refIds: string[]; photoId?: string; label: string };

const EXP = [{ v: '1', l: '24 hours' }, { v: '7', l: '7 days' }, { v: '30', l: '30 days' }, { v: '', l: 'No expiry' }];

export function ShareModal({ preset, onClose }: { preset: SharePreset | null; onClose: () => void }) {
  const db = useDB();
  const toast = useToast();
  const [ids, setIds] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [exp, setExp] = useState('7');
  const [note, setNote] = useState('');
  const [done, setDone] = useState<Share[] | null>(null);
  useEffect(() => { setIds([]); setQ(''); setExp('7'); setNote(''); setDone(null); }, [preset]);
  if (!preset) return null;

  const eligible = db.customers.filter((c) => customerAccessOk(c) && `${c.name} ${c.phone} ${c.city}`.toLowerCase().includes(q.toLowerCase()));
  const msg = (s: Share) => `${db.settings.companyName}: ${preset.label}${note ? ` — ${note}` : ''}\n${shareUrl(s)}\n(Private link — opens only with your mobile number & access code)`;

  return (
    <Modal open onClose={onClose} width={560} title={done ? 'Private links ready' : 'Share privately'}
      footer={done ? <button className="btn primary" onClick={onClose}>Done</button> : <>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ids.length} onClick={async () => {
          const expiresAt = exp ? new Date(Date.now() + +exp * 864e5).toISOString() : null;
          const s = await api.createShares({ scope: preset.scope, refIds: preset.refIds, photoId: preset.photoId, note, expiresAt }, ids);
          setDone(s); toast(`${s.length} private link(s) created`);
        }}>Create {ids.length || ''} link{ids.length === 1 ? '' : 's'}</button></>}>
      <div className="share-what"><Lock size={15} /><div><small>Sharing</small><b>{preset.label}</b></div></div>
      {done ? (
        <div className="share-done">
          <p className="muted tiny">Each link works only for that customer. If they forward it, the other person cannot open it.</p>
          {done.map((s) => {
            const c = db.customers.find((x) => x.id === s.recipientId)!;
            return (
              <div key={s.id} className="share-row">
                <div className="grow"><b>{c.name}</b><small className="mono muted">{shareUrl(s)}</small></div>
                <button className="icon-btn" title="Copy link" onClick={() => { navigator.clipboard?.writeText(msg(s)); toast('Link copied'); }}><Copy size={15} /></button>
                <a className="btn sm wa" target="_blank" rel="noreferrer" href={`https://wa.me/91${c.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(msg(s))}`}><MessageCircle size={14} />Send</a>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="field"><span>Send to approved customers *</span>
            <div className="search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer name or mobile" /></div>
          </div>
          <div className="pick-list">
            {eligible.map((c) => (
              <label key={c.id} className={`pick ${ids.includes(c.id) ? 'on' : ''}`}>
                <input type="checkbox" checked={ids.includes(c.id)} onChange={() => setIds((x) => (x.includes(c.id) ? x.filter((y) => y !== c.id) : [...x, c.id]))} />
                <div><b>{c.name}</b><small className="muted">{c.phone} · {c.type}</small></div>
              </label>
            ))}
            {eligible.length === 0 && <p className="muted tiny pad">No active customers. Approve customers in Customer Access first.</p>}
          </div>
          <div className="form-grid">
            <label className="field"><span>Link expires after</span><select value={exp} onChange={(e) => setExp(e.target.value)}>{EXP.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>
            <label className="field"><span>Message (optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Rates valid this week" /></label>
          </div>
        </>
      )}
    </Modal>
  );
}
