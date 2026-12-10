import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, FolderTree } from 'lucide-react';
import { useDB, api, stockState, uid } from '../data/store';
import type { Category, ShapeKind } from '../data/types';
import { Modal, useToast } from '../components/ui';

const COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#c2410c', '#16a34a', '#475569', '#ca8a04', '#0d9488', '#dc2626'];
const SHAPES: ShapeKind[] = ['box', 'cylinder', 'motor', 'board', 'coil', 'rod', 'gasket', 'tank', 'tool'];

export default function Categories() {
  const db = useDB();
  const nav = useNavigate();
  const toast = useToast();
  const [edit, setEdit] = useState<Category | null>(null);
  const [del, setDel] = useState<Category | null>(null);

  const newCat = (): Category => ({ id: uid('cat'), name: '', prefix: '', color: COLORS[db.categories.length % COLORS.length], description: '', subcategories: [], active: true, createdAt: new Date().toISOString() });

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Categories</h1><p className="muted">Main categories and sub-categories. The prefix and sub-code build the auto Part ID.</p></div>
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
                <div><b className={alerts ? 'amber' : ''}>{alerts}</b><small>Alerts</small></div>
              </div>
              <div className="subs">
                {c.subcategories.map((s) => {
                  const n = ps.filter((p) => p.subcategory === s.name).length;
                  return <button key={s.name} className="chip" onClick={() => nav(`/admin/products?cat=${c.id}&sub=${encodeURIComponent(s.name)}`)}>{s.name} <em className="mono">{s.code}</em> <b>{n}</b></button>;
                })}
              </div>
              <div className="row gap end">
                <button className="btn sm" onClick={() => nav(`/admin/products?cat=${c.id}`)}>View items</button>
                <button className="icon-btn" title="Edit" onClick={() => setEdit(structuredClone(c))}><Pencil size={15} /></button>
                <button className="icon-btn danger" title="Delete" onClick={() => setDel(c)}><Trash2 size={15} /></button>
              </div>
            </section>
          );
        })}
      </div>

      {edit && <CategoryModal value={edit} onClose={() => setEdit(null)} onSave={async (c) => {
        if (!c.name.trim() || !c.prefix.trim()) { toast('Name and prefix are required', 'warn'); return; }
        if (db.categories.some((x) => x.id !== c.id && x.prefix === c.prefix)) { toast(`Prefix ${c.prefix} already used`, 'warn'); return; }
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
    </div>
  );
}

function CategoryModal({ value, onClose, onSave }: { value: Category; onClose: () => void; onSave: (c: Category) => void }) {
  const [c, setC] = useState(value);
  const [sub, setSub] = useState({ name: '', code: '', shape: 'box' as ShapeKind });
  const addSub = () => {
    if (!sub.name.trim()) return;
    const code = (sub.code || sub.name.replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase();
    setC({ ...c, subcategories: [...c.subcategories, { ...sub, name: sub.name.trim(), code }] });
    setSub({ name: '', code: '', shape: 'box' });
  };
  return (
    <Modal open onClose={onClose} title={value.name ? `Edit · ${value.name}` : 'New category'} width={620}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => onSave(c)}>Save category</button></>}>
      <div className="form-grid">
        <label className="field"><span>Category name *</span><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. Water Purifier" /></label>
        <label className="field"><span>Part ID prefix *</span><input className="mono" maxLength={4} value={c.prefix} onChange={(e) => setC({ ...c, prefix: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} placeholder="WP" /></label>
        <label className="field span2"><span>Description</span><input value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} /></label>
        <div className="field"><span>Colour</span><div className="swatches">{COLORS.map((col) => <button key={col} className={c.color === col ? 'on' : ''} style={{ background: col }} onClick={() => setC({ ...c, color: col })} />)}</div></div>
        <label className="check"><input type="checkbox" checked={c.active} onChange={(e) => setC({ ...c, active: e.target.checked })} /> Active (shown in catalogue)</label>
      </div>
      <h4 className="sub-h">Sub-categories</h4>
      <table className="tbl compact">
        <thead><tr><th>Name</th><th>Code</th><th>Placeholder shape</th><th></th></tr></thead>
        <tbody>
          {c.subcategories.map((s, i) => (
            <tr key={i}>
              <td><input value={s.name} onChange={(e) => setC({ ...c, subcategories: c.subcategories.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></td>
              <td><input className="mono" value={s.code} style={{ width: 80 }} onChange={(e) => setC({ ...c, subcategories: c.subcategories.map((x, j) => (j === i ? { ...x, code: e.target.value.toUpperCase() } : x)) })} /></td>
              <td><select value={s.shape} onChange={(e) => setC({ ...c, subcategories: c.subcategories.map((x, j) => (j === i ? { ...x, shape: e.target.value as ShapeKind } : x)) })}>{SHAPES.map((sh) => <option key={sh}>{sh}</option>)}</select></td>
              <td><button className="icon-btn danger" onClick={() => setC({ ...c, subcategories: c.subcategories.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></td>
            </tr>
          ))}
          <tr className="add-row">
            <td><input value={sub.name} onChange={(e) => setSub({ ...sub, name: e.target.value })} placeholder="New sub-category" onKeyDown={(e) => e.key === 'Enter' && addSub()} /></td>
            <td><input className="mono" value={sub.code} style={{ width: 80 }} onChange={(e) => setSub({ ...sub, code: e.target.value.toUpperCase() })} placeholder="AUTO" /></td>
            <td><select value={sub.shape} onChange={(e) => setSub({ ...sub, shape: e.target.value as ShapeKind })}>{SHAPES.map((sh) => <option key={sh}>{sh}</option>)}</select></td>
            <td><button className="btn sm" onClick={addSub}>Add</button></td>
          </tr>
        </tbody>
      </table>
    </Modal>
  );
}
