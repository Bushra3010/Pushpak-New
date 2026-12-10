import { Link } from 'react-router-dom';
import { LayoutDashboard, Store, ArrowRight } from 'lucide-react';
import { useDB } from './data/store';

export default function Portal() {
  const db = useDB();
  return (
    <div className="portal">
      <div className="portal-inner">
        <div className="brandmark lg"><span className="logo-sq">P</span><div><b>PUSHPAK</b><small>REFRIGERATION CENTRE</small></div></div>
        <h1>Parts Inventory &amp; Catalogue System</h1>
        <p className="muted">Demo build for client review · {db.products.length} items · {db.categories.length} categories · data stored in this browser only</p>
        <div className="portal-cards">
          <Link to="/admin" className="portal-card">
            <LayoutDashboard size={28} />
            <h3>Admin Panel</h3>
            <p>Item master, categories, brands, stock in/out, photos, enquiries and reports.</p>
            <span>Open admin <ArrowRight size={16} /></span>
          </Link>
          <Link to="/catalogue" className="portal-card alt">
            <Store size={28} />
            <h3>Catalogue View</h3>
            <p>Browse every category, see what's in stock, view photos &amp; full specifications, send enquiries.</p>
            <span>Open catalogue <ArrowRight size={16} /></span>
          </Link>
        </div>
        <p className="tiny muted">Demo mode — no backend connected. Supabase will be wired in after approval.</p>
      </div>
    </div>
  );
}
