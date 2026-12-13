import { useEffect, useState } from 'react';
import { ClipboardList, Plus, Minus, Trash2, CheckCircle2, MessageCircle } from 'lucide-react';
import { useDB, api, categoryOf, useCustomer } from '../data/store';
import type { CustomerType, Product, EnquiryItem, Enquiry } from '../data/types';
import { PartImage } from '../components/PartImage';
import { Drawer, Empty } from '../components/ui';

export type Line = { productId: string; qty: number };

export function EnquiryDrawer({ open, onClose, lines, setLines }: { open: boolean; onClose: () => void; lines: Line[]; setLines: (f: (l: Line[]) => Line[]) => void }) {
  const db = useDB();
  const cust = useCustomer();
  const blank = { customerName: cust?.name ?? '', phone: cust?.phone ?? '', city: cust?.city ?? '', customerType: (cust?.type ?? localStorage.getItem('pushpak-browse-as') ?? 'Consumer') as CustomerType, note: '' };
  const [form, setForm] = useState(blank);
  const [done, setDone] = useState<Enquiry | null>(null);
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (open) setForm((f) => ({ ...blank, note: f.note })); }, [open, cust?.id]); // eslint-disable-line
  const items = lines.map((l) => ({ l, p: db.products.find((p) => p.id === l.productId) })).filter((x) => x.p) as { l: Line; p: Product }[];
  const phoneOk = form.phone.replace(/\D/g, '').length >= 10;
  const ok = form.customerName.trim() && phoneOk && items.length > 0;

  const submit = async () => {
    setTouched(true);
    if (!ok) return;
    const payload: EnquiryItem[] = items.map(({ l, p }) => ({ productId: p.id, sku: p.sku, name: p.name, qty: l.qty }));
    const e = await api.createEnquiry({ ...form, items: payload });
    setDone(e);
    setLines(() => []);
  };
  const waText = (e: Enquiry) => `Enquiry ${e.number}\n${e.customerName} (${e.customerType})\n` + e.items.map((i) => `• ${i.sku} ${i.name} × ${i.qty}`).join('\n');
  const setQty = (id: string, f: (q: number) => number) => setLines((ls) => ls.map((x) => (x.productId === id ? { ...x, qty: Math.max(1, f(x.qty)) } : x)));

  return (
    <Drawer open={open} onClose={() => { onClose(); setDone(null); }} title={done ? 'Enquiry sent' : `Your enquiry list (${items.length})`}
      footer={done ? <button className="btn block" onClick={() => { setDone(null); onClose(); }}>Continue browsing</button>
        : <button className="btn primary block" onClick={submit} disabled={items.length === 0}>Send enquiry</button>}>
      {done ? (
        <div className="done">
          <CheckCircle2 size={44} />
          <h3>Thank you, {done.customerName}!</h3>
          <p>Your enquiry <b className="mono">{done.number}</b> with {done.items.length} item(s) has been received. We will share a personalised quotation shortly.</p>
          <a className="btn wa" target="_blank" rel="noreferrer" href={`https://wa.me/${db.settings.whatsapp}?text=${encodeURIComponent(waText(done))}`}><MessageCircle size={15} />Also send on WhatsApp</a>
        </div>
      ) : items.length === 0 ? (
        <Empty icon={<ClipboardList size={36} />} title="Your list is empty" text="Add parts from the catalogue to request a quotation." />
      ) : (
        <>
          <div className="e-lines">
            {items.map(({ l, p }) => (
              <div key={p.id} className="e-line">
                <PartImage product={p} category={categoryOf(db, p.categoryId)} className="thumb" />
                <div className="grow"><b>{p.name}</b><small className="mono muted">{p.sku}</small></div>
                <div className="qty sm">
                  <button onClick={() => setQty(p.id, (q) => q - 1)}><Minus size={12} /></button>
                  <input type="number" value={l.qty} min={1} onChange={(e) => setQty(p.id, () => +e.target.value)} />
                  <button onClick={() => setQty(p.id, (q) => q + 1)}><Plus size={12} /></button>
                </div>
                <button className="icon-btn danger" onClick={() => setLines((ls) => ls.filter((x) => x.productId !== p.id))}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
          <h4 className="sub-h">Your details</h4>
          <div className="form-grid">
            <label className="field span2"><span>Name / Shop name *</span><input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />{touched && !form.customerName.trim() && <em className="err">Required</em>}</label>
            <label className="field"><span>Mobile *</span><input inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />{touched && !phoneOk && <em className="err">Enter a 10-digit number</em>}</label>
            <label className="field"><span>City / Area</span><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
            <label className="field span2"><span>I am a</span>
              <select value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value as CustomerType })}>
                {(['Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer'] as CustomerType[]).map((t) => <option key={t}>{t}</option>)}
              </select></label>
            <label className="field span2"><span>Note (appliance model, urgency…)</span><textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
        </>
      )}
    </Drawer>
  );
}
