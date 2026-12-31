import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, FolderTree, ArrowUp, ArrowDown, ListPlus, Share2 } from 'lucide-react';
import { useDB, api, stockState, uid, can, useStaff } from '../data/store';
import { ShareModal, type SharePreset } from './ShareModal';
import type { Category, FieldDef, FieldType, ShapeKind, Subcategory } from '../data/types';
import { Modal, useToast, compressImage } from '../components/ui';
import { CategoryCover } from '../components/ApplianceArt';

export const COLORS = ['#1d4ed8', '#0891b2', '#7c3aed', '#db2777', '#c2410c', '#16a34a', '#475569', '#ca8a04', '#0d9488', '#dc2626'];
const SHAPES: ShapeKind[] = ['box', 'cylinder', 'motor', 'board', 'coil', 'rod', 'gasket', 'tank', 'tool'];
const TYPES: { v: FieldType; l: string }[] = [{ v: 'text', l: 'Text' }, { v: 'number', l: 'Number' }, { v: 'select', l: 'Dropdown' }, { v: 'textarea', l: 'Long text' }];

export default function Categories() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [edit, setEdit] = useState<Category | null>(null);
  const [del, setDel] = useState<Category | null>(null);
  const [share, setShare] = useState<SharePreset | null>(null);
  const canShare = can('shares.manage', useStaff());

  const newCat = (): Category => ({ id: uid('cat'), name: '', prefix: '', color: COLORS[db.categories.length % COLORS.length], description: '', fields: [], subcategories: [], active: true, createdAt: new Date().toISOString() });

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Categories &amp; Spec Fields</h1><p className="muted">Set categories, part types and the specification fields you want to fill for each part.</p></div>
        <button className="btn primary" onClick={() => setEdit(newCat())}><Plus size={15} />New category</button>
      </div>

      <div className="cat-grid">
        {db.categories.map((c) => {
          const ps = db.products.filter((p) => p.categoryId === c.id && p.status !== 'archived');
          const units = ps.reduce((s, p) => s + p.stockQty, 0);
          const alerts = ps.filter((p) => stockState(p) !== 'ok').length;
          return (
            <section key={c.id} className="card cat-card" style={{ ['--c' as string]: c.color }}>
              <div className="cat-top">
                <span className="cat-ico"><FolderTree size={18} /></span>
                <div className="grow"><h3>{c.name} {!c.active && <span className="badge st-archived">inactive</span>}</h3><small className="muted">{c.description}</small></div>
                <span className="mono prefix">{c.prefix}</span>
              </div>
              <div className="cat-stats">
                <div><b>{ps.length}</b><small>Items</small></div>
                <div><b>{units.toLocaleString('en-IN')}</b><small>Units</small></div>
                <div><b>{c.fields.length + c.subcategories.reduce((n, s) => n + s.fields.length, 0)}</b><small>Spec fields</small></div>
                <div><b className={alerts ? 'amber' : ''}>{alerts}</b><small>Alerts</small></div>
              </div>
              <div className="subs">
                {c.subcategories.map((s) => {
                  const n = ps.filter((p) => p.subcategory === s.name).length;
                  return <button key={s.name} className="chip" onClick={() => nav(`/admin/products?cat=${c.id}&sub=${encodeURIComponent(s.name)}`)}>{s.name} <em className="mono">{s.code}</em> <b>{n}</b></button>;
                })}
              </div>
              <div className="row gap end">
                {canShare && <button className="btn sm primary" disabled={!ps.length} onClick={() => setShare({ scope: 'category', refIds: [c.id], label: `All ${c.name} items` })}><Share2 size={14} />Share</button>}
                <button className="btn sm" onClick={() => nav(`/admin/products?cat=${c.id}`)}>View items</button>
                <button className="btn sm" onClick={() => setEdit(structuredClone(c))}><Pencil size={14} />Edit &amp; fields</button>
                <button className="icon-btn danger" title="Delete" onClick={() => setDel(c)}><Trash2 size={15} /></button>
              </div>
            </section>
          );
        })}
      </div>

      {edit && <CategoryModal value={edit} onClose={() => setEdit(null)} onSave={async (c) => {
        if (!c.name.trim() || !c.prefix.trim()) { toast('Name and prefix are required', 'warn'); return; }
        if (db.categories.some((x) => x.id !== c.id && x.prefix === c.prefix)) { toast(`Prefix ${c.prefix} already used`, 'warn'); return; }
        const bad = [...c.fields, ...c.subcategories.flatMap((s) => s.fields)].find((f) => !f.label.trim());
        if (bad) { toast('Every field needs a name', 'warn'); return; }
        await api.saveCategory(c); toast(`Category “${c.name}” saved`); setEdit(null);
      }} />}

      <Modal open={!!del} onClose={() => setDel(null)} title="Delete category?" width={420}
        footer={<><button className="btn" onClick={() => setDel(null)}>Cancel</button>
          <button className="btn danger solid" disabled={!!del && db.products.some((p) => p.categoryId === del.id)}
            onClick={async () => { await api.deleteCategory(del!.id); toast('Category deleted'); setDel(null); }}>Delete</button></>}>
        {del && db.products.some((p) => p.categoryId === del.id)
          ? <p>“{del.name}” still has <b>{db.products.filter((p) => p.categoryId === del.id).length}</b> items. Move or delete them first, or mark the category inactive.</p>
          : <p>Delete “{del?.name}”? This cannot be undone.</p>}
      </Modal>
      <ShareModal preset={share} onClose={() => setShare(null)} />
    </div>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || uid('f');

export function FieldsEditor({ fields, onChange, hint }: { fields: FieldDef[]; onChange: (f: FieldDef[]) => void; hint?: string }) {
  const upd = (i: number, patch: Partial<FieldDef>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const move = (i: number, d: number) => { const n = [...fields]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
  return (
    <div className="fields-ed">
      {hint && <p className="tiny muted" style={{ margin: '0 0 8px' }}>{hint}</p>}
      {fields.length > 0 && (
        <table className="tbl compact">
          <thead><tr><th>Field name</th><th>Type</th><th>Unit</th><th>Options (comma)</th><th title="Show on catalogue card">Card</th><th title="Required">Req.</th><th></th></tr></thead>
          <tbody>
            {fields.map((f, i) => (
              <tr key={i}>
                <td><input value={f.label} placeholder="e.g. Voltage" onChange={(e) => upd(i, { label: e.target.value, key: f.key || slug(e.target.value) })} /></td>
                <td><select value={f.type} onChange={(e) => upd(i, { type: e.target.value as FieldType })}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></td>
                <td><input value={f.unit ?? ''} style={{ width: 70 }} onChange={(e) => upd(i, { unit: e.target.value })} /></td>
                <td><input value={(f.options ?? []).join(', ')} disabled={f.type !== 'select'} placeholder={f.type === 'select' ? 'A, B, C' : '—'} onChange={(e) => upd(i, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></td>
                <td className="center-c"><input type="checkbox" checked={f.showOnCard} onChange={(e) => upd(i, { showOnCard: e.target.checked })} /></td>
                <td className="center-c"><input type="checkbox" checked={!!f.required} onChange={(e) => upd(i, { required: e.target.checked })} /></td>
                <td className="actions">
                  <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                  <button className="icon-btn" disabled={i === fields.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                  <button className="icon-btn danger" onClick={() => onChange(fields.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="btn sm" onClick={() => onChange([...fields, { key: uid('f'), label: '', type: 'text', showOnCard: false }])}><ListPlus size={14} />Add field</button>
    </div>
  );
}

function CategoryModal({ value, onClose, onSave }: { value: Category; onClose: () => void; onSave: (c: Category) => void }) {
  const [c, setC] = useState(value);
  const [tab, setTab] = useState<'info' | 'fields' | number>('info');
  const [sub, setSub] = useState({ name: '', code: '', shape: 'box' as ShapeKind });
  const addSub = () => {
    if (!sub.name.trim()) return;
    const code = (sub.code || sub.name.replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase();
    setC({ ...c, subcategories: [...c.subcategories, { ...sub, name: sub.name.trim(), code, fields: [] }] });
    setSub({ name: '', code: '', shape: 'box' });
  };
  const setSubAt = (i: number, patch: Partial<Subcategory>) => setC({ ...c, subcategories: c.subcategories.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  return (
    <Modal open onClose={onClose} title={value.name ? `Edit · ${value.name}` : 'New category'} width={900}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => onSave(c)}>Save category</button></>}>
      <div className="tabs" style={{ marginBottom: 16 }}>
        <button className={tab === 'info' ? 'on' : ''} onClick={() => setTab('info')}>Details &amp; part types</button>
        <button className={tab === 'fields' ? 'on' : ''} onClick={() => setTab('fields')}>Common spec fields <em>{c.fields.length}</em></button>
        {c.subcategories.map((s, i) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{s.name || 'Part type'} <em>{s.fields.length}</em></button>)}
      </div>

      {tab === 'info' && (
        <>
          <div className="form-grid">
            <label className="field"><span>Category name *</span><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. Water Purifier" /></label>
            <label className="field"><span>Part ID prefix *</span><input className="mono" maxLength={4} value={c.prefix} onChange={(e) => setC({ ...c, prefix: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} placeholder="WP" /></label>
            <label className="field span2"><span>Description</span><input value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} /></label>
            <div className="field"><span>Colour</span><div className="swatches">{COLORS.map((col) => <button key={col} className={c.color === col ? 'on' : ''} style={{ background: col }} onClick={() => setC({ ...c, color: col })} />)}</div></div>
            <label className="check"><input type="checkbox" checked={c.active} onChange={(e) => setC({ ...c, active: e.target.checked })} /> Active (shown on website)</label>
            <div className="field span2"><span>Website tile photo (e.g. a photo of the AC / fridge)</span>
              <div className="cover-ed">
                <div className="cover-prev"><CategoryCover c={c} /></div>
                <div className="row gap wrap">
                  <label className="btn sm">Upload photo<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setC({ ...c, image: await compressImage(f, 700) }); e.target.value = ''; }} /></label>
                  {c.image && <button className="btn sm danger" onClick={() => setC({ ...c, image: undefined })}>Use drawing instead</button>}
                  <small className="hint">Without a photo, a clean drawing of the appliance is shown.</small>
                </div>
              </div></div>
          </div>
          <h4 className="sub-h">Part types (sub-categories)</h4>
          <table className="tbl compact">
            <thead><tr><th>Name</th><th>Code</th><th>Placeholder shape</th><th>Own fields</th><th></th></tr></thead>
            <tbody>
              {c.subcategories.map((s, i) => (
                <tr key={i}>
                  <td><input value={s.name} onChange={(e) => setSubAt(i, { name: e.target.value })} /></td>
                  <td><input className="mono" value={s.code} style={{ width: 80 }} onChange={(e) => setSubAt(i, { code: e.target.value.toUpperCase() })} /></td>
                  <td><select value={s.shape} onChange={(e) => setSubAt(i, { shape: e.target.value as ShapeKind })}>{SHAPES.map((sh) => <option key={sh}>{sh}</option>)}</select></td>
                  <td><button className="link" onClick={() => setTab(i)}>{s.fields.length} field(s) — edit</button></td>
                  <td><button className="icon-btn danger" onClick={() => setC({ ...c, subcategories: c.subcategories.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></td>
                </tr>
              ))}
              <tr className="add-row">
                <td><input value={sub.name} onChange={(e) => setSub({ ...sub, name: e.target.value })} placeholder="New part type" onKeyDown={(e) => e.key === 'Enter' && addSub()} /></td>
                <td><input className="mono" value={sub.code} style={{ width: 80 }} onChange={(e) => setSub({ ...sub, code: e.target.value.toUpperCase() })} placeholder="AUTO" /></td>
                <td><select value={sub.shape} onChange={(e) => setSub({ ...sub, shape: e.target.value as ShapeKind })}>{SHAPES.map((sh) => <option key={sh}>{sh}</option>)}</select></td>
                <td></td>
                <td><button className="btn sm" onClick={addSub}>Add</button></td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {tab === 'fields' && <FieldsEditor fields={c.fields} onChange={(fields) => setC({ ...c, fields })} hint={`These fields appear for every item in ${c.name || 'this category'}. Tick “Card” to show a field on the website card.`} />}
      {typeof tab === 'number' && c.subcategories[tab] && (
        <FieldsEditor fields={c.subcategories[tab].fields} onChange={(fields) => setSubAt(tab, { fields })}
          hint={`Extra fields only for “${c.subcategories[tab].name}” parts (added after the common fields).`} />
      )}
    </Modal>
  );
}
