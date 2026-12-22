import { Route, Routes } from 'react-router-dom';
import AdminLayout, { RequireAuth, RequirePerm } from './AdminLayout';
import Login from './Login';
import Dashboard from './Dashboard';
import Products from './Products';
import ProductForm from './ProductForm';
import Categories from './Categories';
import Brands from './Brands';
import StockLedger from './StockLedger';
import Enquiries from './Enquiries';
import SettingsPage from './Settings';
import Staff from './Staff';
import Customers from './Customers';
import Shares from './Shares';
import Guides from './Guides';
import Leads from './Leads';
import Users from './Users';

/** The whole admin panel; loaded separately so the customer website stays light. */
export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<RequireAuth><AdminLayout /></RequireAuth>}>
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
        <Route path="users" element={<RequirePerm perm="users.manage"><Users /></RequirePerm>} />
        <Route path="customers" element={<RequirePerm perm="customers.manage"><Customers /></RequirePerm>} />
        <Route path="shares" element={<RequirePerm perm="shares.manage"><Shares /></RequirePerm>} />
        <Route path="guides" element={<RequirePerm perm="guides.manage"><Guides /></RequirePerm>} />
      </Route>
    </Routes>
  );
}
