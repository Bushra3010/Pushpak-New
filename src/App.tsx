import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useStatus, reload } from './data/store';
import Portal from './Portal';
import AdminLayout, { RequireAuth } from './admin/AdminLayout';
import Login from './admin/Login';
import Dashboard from './admin/Dashboard';
import Products from './admin/Products';
import ProductForm from './admin/ProductForm';
import Categories from './admin/Categories';
import Brands from './admin/Brands';
import StockLedger from './admin/StockLedger';
import Enquiries from './admin/Enquiries';
import SettingsPage from './admin/Settings';
import Staff from './admin/Staff';
import Customers from './admin/Customers';
import Shares from './admin/Shares';
import Guides from './admin/Guides';
import Leads from './admin/Leads';
import { RequirePerm } from './admin/AdminLayout';
import SiteLayout from './catalog/SiteLayout';
import GuidesPage, { GuideDetail } from './catalog/GuidesPage';
import SharedView from './catalog/SharedView';
import CustomerLogin from './catalog/CustomerLogin';
import Catalog, { CategoryPage } from './catalog/Catalog';

export default function App() {
  const st = useStatus();
  const wantMode = useLocation().pathname.startsWith('/admin') ? 'staff' : 'customer';
  // the route can change a moment before the data for it starts loading: wait, so signed-in staff are not sent to the sign-in page
  if (!st.ready || st.mode !== wantMode) return <div className="boot"><span className="logo-sq">P</span><p>Loading…</p></div>;
  if (st.error) return <div className="boot"><span className="logo-sq">P</span><p>Could not reach the server.<br /><small className="muted">{st.error}</small></p><button className="btn primary" onClick={() => reload()}>Try again</button></div>;
  return (
    <Routes>
      <Route path="/" element={<Portal />} />
      <Route element={<SiteLayout />}>
        <Route path="/catalogue" element={<Catalog />} />
        <Route path="/catalogue/c/:id" element={<CategoryPage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:id" element={<GuideDetail />} />
        <Route path="/s/:token" element={<SharedView />} />
        <Route path="/login" element={<CustomerLogin />} />
      </Route>
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<RequirePerm perm="products.edit"><ProductForm /></RequirePerm>} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="categories" element={<RequirePerm perm="categories.manage"><Categories /></RequirePerm>} />
        <Route path="brands" element={<RequirePerm perm="brands.manage"><Brands /></RequirePerm>} />
        <Route path="stock" element={<StockLedger />} />
        <Route path="leads" element={<RequirePerm perm="leads.manage"><Leads /></RequirePerm>} />
        <Route path="enquiries" element={<RequirePerm perm="enquiries.manage"><Enquiries /></RequirePerm>} />
        <Route path="settings" element={<RequirePerm perm="settings.manage"><SettingsPage /></RequirePerm>} />
        <Route path="staff" element={<RequirePerm perm="staff.manage"><Staff /></RequirePerm>} />
        <Route path="customers" element={<RequirePerm perm="customers.manage"><Customers /></RequirePerm>} />
        <Route path="shares" element={<RequirePerm perm="shares.manage"><Shares /></RequirePerm>} />
        <Route path="guides" element={<RequirePerm perm="guides.manage"><Guides /></RequirePerm>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
