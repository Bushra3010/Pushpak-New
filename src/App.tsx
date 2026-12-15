import { Navigate, Route, Routes } from 'react-router-dom';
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
import { RequirePerm } from './admin/AdminLayout';
import SiteLayout from './catalog/SiteLayout';
import GuidesPage, { GuideDetail } from './catalog/GuidesPage';
import SharedView from './catalog/SharedView';
import CustomerLogin from './catalog/CustomerLogin';
import Catalog, { CategoryPage } from './catalog/Catalog';
import AppGate from './catalog/AppGate';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Portal />} />
      <Route element={<AppGate><SiteLayout /></AppGate>}>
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
