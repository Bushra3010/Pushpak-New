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
import Catalog from './catalog/Catalog';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Portal />} />
      <Route path="/catalogue" element={<Catalog />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="brands" element={<Brands />} />
        <Route path="stock" element={<StockLedger />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
