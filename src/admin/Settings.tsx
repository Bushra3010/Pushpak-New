import { useState } from 'react';
import { RotateCcw, Database, Save } from 'lucide-react';
import { useDB, api } from '../data/store';
import { Modal, useToast } from '../components/ui';
import type { Settings } from '../data/types';

export default function SettingsPage() {
  const db = useDB();
  const toast = useToast();
  const [s, setS] = useState<Settings>(db.settings);
  const [reset, setReset] = useState(false);
  const f = (k: keyof Settings, label: string, span = '') => (
    <label className={`field ${span}`}><span>{label}</span><input value={String(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></label>
  );
  const size = (new Blob([localStorage.getItem('pushpak-erp-db-v1') ?? '']).size / 1024).toFixed(0);
  return (
    <div className="page narrow">
      <div className="page-head"><div><h1>Settings</h1><p className="muted">Company profile and catalogue display options.</p></div>
        <button className="btn primary" onClick={async () => { await api.saveSettings(s); toast('Settings saved'); }}><Save size={15} />Save</button></div>
      <section className="card">
        <div className="card-head"><h3>Company profile</h3></div>
        <div className="form-grid">
          {f('companyName', 'Company name')}{f('tagline', 'Tagline')}{f('address', 'Address', 'span2')}
          {f('phone', 'Phone')}{f('whatsapp', 'WhatsApp number (with country code)')}{f('email', 'Email')}{f('gstin', 'GSTIN')}
        </div>
      </section>
      <section className="card">
        <div className="card-head"><h3>Catalogue options</h3></div>
        <label className="check"><input type="checkbox" checked={s.showStockInCatalogue} onChange={(e) => setS({ ...s, showStockInCatalogue: e.target.checked })} /> Show stock availability (In stock / Low / Out) in catalogue</label>
        <label className="check"><input type="checkbox" checked={s.showPricesInCatalogue} onChange={(e) => setS({ ...s, showPricesInCatalogue: e.target.checked })} /> Show selling prices in catalogue (otherwise “Price on request”)</label>
      </section>
      <section className="card">
        <div className="card-head"><h3><Database size={16} style={{ verticalAlign: -3 }} /> Demo data</h3></div>
        <p className="muted">This demo stores everything in this browser (≈{size} KB used). After approval it will be connected to a Supabase database with photo storage and user logins.</p>
        <button className="btn danger" onClick={() => setReset(true)}><RotateCcw size={15} />Reset demo data</button>
      </section>
      <Modal open={reset} onClose={() => setReset(false)} title="Reset demo data?" width={420}
        footer={<><button className="btn" onClick={() => setReset(false)}>Cancel</button>
          <button className="btn danger solid" onClick={async () => { await api.resetDemo(); setS(db.settings); setReset(false); toast('Demo data restored'); setTimeout(() => location.reload(), 300); }}>Reset</button></>}>
        <p>All items, photos, stock entries and enquiries you added in this browser will be replaced with the original 24 sample items.</p>
      </Modal>
    </div>
  );
}
