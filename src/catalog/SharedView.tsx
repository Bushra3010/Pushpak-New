import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock, Ban, Clock, Gift, MessageCircle, ClipboardList } from 'lucide-react';
import { useDB, useCustomer, shareState, shareProducts, api, categoryOf } from '../data/store';
import type { Product } from '../data/types';
import { fmtDate } from '../components/ui';
import { ProductCard, ProductPost } from './ProductPost';
import CustomerLogin from './CustomerLogin';

export default function SharedView() {
  const { token } = useParams();
  const db = useDB();
  const cust = useCustomer();
  const share = db.shares.find((s) => s.token === token);
  const [open, setOpen] = useState<Product | null>(null);
  const ok = !!share && !!cust && share.recipientId === cust.id && shareState(share) === 'active';
  useEffect(() => { if (ok) api.openShare(share!.id); }, [ok]); // eslint-disable-line

  if (!cust) return <CustomerLogin />;
  if (!share) return <Notice icon={<Lock size={36} />} title="This link is not for you" text="It was shared privately with another customer, or it has been removed. Ask Pushpak to share it with you." />;
  if (share.recipientId !== cust.id) return <Notice icon={<Lock size={36} />} title="This link is not for you" text="It was shared privately with another customer and cannot be forwarded. Ask Pushpak to share it with you." />;
  const st = shareState(share);
  if (st === 'revoked') return <Notice icon={<Ban size={36} />} title="Link withdrawn" text="The shop has withdrawn this link." />;
  if (st === 'expired') return <Notice icon={<Clock size={36} />} title="Link expired" text={`This link expired on ${fmtDate(share.expiresAt!)}. Ask the shop for a fresh one.`} />;

  const items = shareProducts(db, share);
  const title = share.scope === 'category' ? `${categoryOf(db, share.refIds[0])?.name} — full range` : share.scope === 'brand' ? `${share.refIds[0]} parts` : share.scope === 'photo' ? 'A photo shared with you' : items.length === 1 ? items[0].name : `${items.length} parts for you`;
  return (
    <div className="home">
      <section className="panel shared-hd">
        <small className="eyebrow"><Gift size={13} /> SHARED PRIVATELY WITH {cust.name.toUpperCase()}</small>
        <h2>{title}</h2>
        {share.note && <p className="note">“{share.note}” — {share.createdBy}</p>}
        <div className="how-order"><span><MessageCircle size={15} />Tap <b>WhatsApp</b> on a part to order it</span><span><ClipboardList size={15} />or add parts to your list and send them together</span></div>
        <p className="muted tiny">Shared {fmtDate(share.createdAt)}{share.expiresAt ? ` · valid till ${fmtDate(share.expiresAt, true)}` : ''}. This link works only for you.</p>
      </section>
      <section className="panel">
        <div className="p-grid">{items.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
      </section>
      {open && <ProductPost p={open} onClose={() => setOpen(null)} onlyPhotoId={share.scope === 'photo' ? share.photoId : undefined} />}
    </div>
  );
}

function Notice({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="home"><section className="panel notice">{icon}<h2>{title}</h2><p className="muted">{text}</p><Link to="/catalogue" className="btn primary">Go to catalogue</Link></section></div>;
}
