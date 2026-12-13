import { useState } from 'react';
import { Plus, Pencil, Trash2, BookOpen, ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';
import { useDB, api, uid, categoryOf } from '../data/store';
import type { Guide } from '../data/types';
import { Modal, useToast, fmtDate, Empty } from '../components/ui';

export default function Guides() {
  const db = useDB();
  const toast = useToast();
  const [edit, setEdit] = useState<Guide | null>(null);
  const blank = (): Guide => ({ id: uid('gd'), title: '', categoryId: db.categories[0]?.id ?? '', summary: '', sections: [{ id: uid('s'), heading: '', body: '' }], productIds: [], status: 'draft', updatedAt: new Date().toISOString() });

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Buying Guides</h1><p className="muted">Help customers choose the right part. Published guides appear on the website under “Buying Guides”.</p></div>
        <button className="btn primary" onClick={() => setEdit(blank())}><Plus size={15} />New guide</button>
      </div>
      {db.guides.length === 0 ? <div className="card"><Empty icon={<BookOpen size={36} />} title="No guides yet" /></div> : (
        <div className="guide-admin-grid">
          {db.guides.map((g) => {
            const c = categoryOf(db, g.categoryId);
            return (
              <section key={g.id} className="card guide-card" style={{ ['--c' as string]: c?.color }}>
                <div className="row between"><span className="chip"><i className="dot" style={{ background: c?.color }} />{c?.name}</span><span className={`badge ${g.status === 'published' ? 'st-active' : 'st-draft'}`}>{g.status}</span></div>
                <h3>{g.title}</h3>
                <p className="muted">{g.summary}</p>
                <small className="muted">{g.sections.length} sections · {g.productIds.length} linked items · updated {fmtDate(g.updatedAt)}</small>
                <div className="row gap end">
                  {g.status === 'published' && <a className="btn sm" href={`#/guides/${g.id}`} target="_blank" rel="noreferrer"><ExternalLink size={14} />View</a>}
                  <button className="btn sm" onClick={() => setEdit(structuredClone(g))}><Pencil size={14} />Edit</button>
                  <button className="icon-btn danger" onClick={async () => { await api.deleteGuide(g.id); toast('Guide deleted'); }}><Trash2 size={15} /></button>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {edit && <GuideEditor value={edit} onClose={() => setEdit(null)} onSave={async (g) => {
        if (!g.title.trim()) { toast('Title is required', 'warn'); return; }
        await api.saveGuide(g); toast('Guide saved'); setEdit(null);
      }} />}
    </div>
  );
}

function GuideEditor({ value, onClose, onSave }: { value: Guide; onClose: () => void; onSave: (g: Guide) => void }) {
  const db = useDB();
  const [g, setG] = useState(value);
  const setSec = (i: number, patch: Partial<Guide['sections'][number]>) => setG({ ...g, sections: g.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => { const n = [...g.sections]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setG({ ...g, sections: n }); };
  const prods = db.products.filter((p) => p.status === 'active' && (p.categoryId === g.categoryId || g.productIds.includes(p.id)));
  return (
    <Modal open onClose={onClose} width={860} title={value.title ? `Edit guide` : 'New buying guide'}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={() => onSave({ ...g, status: 'draft' })}>Save draft</button>
        <button className="btn primary" onClick={() => onSave({ ...g, status: 'published' })}>Publish</button></>}>
      <div className="form-grid">
        <label className="field span2"><span>Title *</span><input value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} placeholder="e.g. How to choose the right compressor" /></label>
        <label className="field"><span>Category</span><select value={g.categoryId} onChange={(e) => setG({ ...g, categoryId: e.target.value })}>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Short summary</span><input value={g.summary} onChange={(e) => setG({ ...g, summary: e.target.value })} /></label>
      </div>
      <h4 className="sub-h">Sections (steps / tips)</h4>
      <div className="sections-ed">
        {g.sections.map((s, i) => (
          <div key={s.id} className="sec-ed">
            <div className="row gap"><b className="sec-no">{i + 1}</b>
              <input className="grow" value={s.heading} onChange={(e) => setSec(i, { heading: e.target.value })} placeholder="Heading" />
              <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
              <button className="icon-btn" disabled={i === g.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
              <button className="icon-btn danger" onClick={() => setG({ ...g, sections: g.sections.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
            </div>
            <textarea rows={3} value={s.body} onChange={(e) => setSec(i, { body: e.target.value })} placeholder="Explain in simple words…" />
          </div>
        ))}
        <button className="btn sm" onClick={() => setG({ ...g, sections: [...g.sections, { id: uid('s'), heading: '', body: '' }] })}><Plus size={14} />Add section</button>
      </div>
      <h4 className="sub-h">Recommended items ({g.productIds.length})</h4>
      <div className="chips-pick">
        {prods.map((p) => (
          <button key={p.id} className={`chip ${g.productIds.includes(p.id) ? 'on' : ''}`}
            onClick={() => setG({ ...g, productIds: g.productIds.includes(p.id) ? g.productIds.filter((x) => x !== p.id) : [...g.productIds, p.id] })}>
            <span className="mono">{p.sku}</span> {p.name}
          </button>
        ))}
      </div>
    </Modal>
  );
}
