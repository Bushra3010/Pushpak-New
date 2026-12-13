import { useState } from 'react';
import { Plus, Copy, Ban, Share2, MessageCircle } from 'lucide-react';
import { useDB, api, shareState, shareProducts, shareUrl } from '../data/store';
import type { Share, ShareScope } from '../data/types';
import { Modal, useToast, timeAgo, fmtDate, Empty } from '../components/ui';
import { ShareModal, type SharePreset } from './ShareModal';

const SCOPES: { v: ShareScope; l: string }[] = [{ v: 'product', l: 'Single item' }, { v: 'category', l: 'Whole category' }, { v: 'brand', l: 'Whole brand' }, { v: 'selection', l: 'Hand-picked items' }];

export default function Shares() {
  const db = useDB();
  const toast = useToast();
  const [filter, setFilter] = useState('');
  const [pick, setPick] = useState(false);
  const [preset, setPreset] = useState<SharePreset | null>(null);
  const rows = db.shares.filter((s) => !filter || shareState(s) === filter);

  const what = (s: Share) => {
    if (s.scope === 'category') return `Category · ${db.categories.find((c) => c.id === s.refIds[0])?.name}`;
    if (s.scope === 'brand') return `Brand · ${s.refIds[0]}`;
    const ps = db.products.filter((p) => s.refIds.includes(p.id));
    if (s.scope === 'photo') return `Photo · ${ps[0]?.name} (${ps[0]?.images.find((i) => i.id === s.photoId)?.label ?? 'photo'})`;
    return s.scope === 'product' ? `Item · ${ps[0]?.name ?? '—'}` : `${ps.length} items · ${ps.map((p) => p.sku).join(', ')}`;
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Shared Links</h1><p className="muted">Private links you sent. Each link opens only for the customer it was sent to — forwarding it does not work.</p></div>
        <button className="btn primary" onClick={() => setPick(true)}><Plus size={15} />New share</button>
      </div>
      <div className="tabs">
        {[['', 'All'], ['active', 'Active'], ['expired', 'Expired'], ['revoked', 'Revoked']].map(([v, l]) => (
          <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{l} <em>{v ? db.shares.filter((s) => shareState(s) === v).length : db.shares.length}</em></button>
        ))}
      </div>
      <div className="card flush">
        {rows.length === 0 ? <Empty icon={<Share2 size={36} />} title="No shared links" text="Share an item, photo, category or brand from Item Master or here." /> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Shared with</th><th>What</th><th className="num">Items</th><th>Status</th><th>Expires</th><th className="num">Opened</th><th>Last opened</th><th>By</th><th></th></tr></thead>
              <tbody>
                {rows.map((s) => {
                  const c = db.customers.find((x) => x.id === s.recipientId);
                  const st = shareState(s);
                  return (
                    <tr key={s.id}>
                      <td><b>{c?.name ?? 'Removed customer'}</b><small className="muted">{c?.phone}</small></td>
                      <td style={{ maxWidth: 320, whiteSpace: 'normal' }}>{what(s)}{s.note && <small className="muted">“{s.note}”</small>}</td>
                      <td className="num">{shareProducts(db, s).length}</td>
                      <td><span className={`badge ${st === 'active' ? 'st-active' : st === 'expired' ? 'stock-low' : 'stock-out'}`}>{st}</span></td>
                      <td className="muted">{s.expiresAt ? fmtDate(s.expiresAt, true) : 'Never'}</td>
                      <td className="num">{s.views}×</td>
                      <td className="muted">{s.lastOpenedAt ? timeAgo(s.lastOpenedAt) : 'Not yet'}</td>
                      <td className="muted">{s.createdBy}</td>
                      <td className="actions">
                        <button className="icon-btn" title="Copy link" onClick={() => { navigator.clipboard?.writeText(shareUrl(s)); toast('Link copied'); }}><Copy size={15} /></button>
                        {c && <a className="icon-btn" title="Resend on WhatsApp" target="_blank" rel="noreferrer" href={`https://wa.me/91${c.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(shareUrl(s))}`}><MessageCircle size={15} /></a>}
                        {st === 'active' && <button className="icon-btn danger" title="Revoke now" onClick={async () => { await api.revokeShare(s.id); toast('Link revoked — it no longer opens'); }}><Ban size={15} /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {pick && <PickScope onClose={() => setPick(false)} onPick={(p) => { setPick(false); setPreset(p); }} />}
      <ShareModal preset={preset} onClose={() => setPreset(null)} />
    </div>
  );
}

function PickScope({ onClose, onPick }: { onClose: () => void; onPick: (p: SharePreset) => void }) {
  const db = useDB();
  const [scope, setScope] = useState<ShareScope>('product');
  const [ids, setIds] = useState<string[]>([]);
  const live = db.products.filter((p) => p.status === 'active');
  const go = () => {
    if (!ids.length) return;
    if (scope === 'category') onPick({ scope, refIds: ids.slice(0, 1), label: `All ${db.categories.find((c) => c.id === ids[0])?.name} items` });
    else if (scope === 'brand') onPick({ scope, refIds: ids.slice(0, 1), label: `All ${ids[0]} items` });
    else if (scope === 'product') { const p = live.find((x) => x.id === ids[0])!; onPick({ scope, refIds: [p.id], label: `${p.name} (${p.sku})` }); }
    else onPick({ scope, refIds: ids, label: `${ids.length} selected items` });
  };
  const toggle = (id: string, multi: boolean) => setIds((x) => (multi ? (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]) : [id]));
  return (
    <Modal open onClose={onClose} title="What do you want to share?" width={620}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ids.length} onClick={go}>Next: choose customers</button></>}>
      <div className="seg wide">{SCOPES.map((s) => <button key={s.v} className={scope === s.v ? 'on' : ''} onClick={() => { setScope(s.v); setIds([]); }}>{s.l}</button>)}</div>
      <div className="pick-list tall">
        {scope === 'category' && db.categories.map((c) => <label key={c.id} className={`pick ${ids.includes(c.id) ? 'on' : ''}`}><input type="radio" checked={ids.includes(c.id)} onChange={() => toggle(c.id, false)} /><div><b>{c.name}</b><small className="muted">{live.filter((p) => p.categoryId === c.id).length} items</small></div></label>)}
        {scope === 'brand' && db.brands.map((b) => <label key={b.id} className={`pick ${ids.includes(b.name) ? 'on' : ''}`}><input type="radio" checked={ids.includes(b.name)} onChange={() => toggle(b.name, false)} /><div><b>{b.name}</b><small className="muted">{live.filter((p) => p.brand === b.name).length} items</small></div></label>)}
        {(scope === 'product' || scope === 'selection') && live.map((p) => (
          <label key={p.id} className={`pick ${ids.includes(p.id) ? 'on' : ''}`}>
            <input type={scope === 'product' ? 'radio' : 'checkbox'} checked={ids.includes(p.id)} onChange={() => toggle(p.id, scope === 'selection')} />
            <div><b>{p.name}</b><small className="muted mono">{p.sku} · {p.brand}</small></div>
          </label>
        ))}
      </div>
      <p className="tiny muted">To share a single photo, open the item and use the share icon on that photo.</p>
    </Modal>
  );
}
