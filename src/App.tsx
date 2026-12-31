import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useStatus, reload } from './data/store';
import Portal from './Portal';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LOADING_EVENT } from './data/supabase';

const loadAdmin = () => import('./admin/AdminApp');
const AdminApp = lazy(loadAdmin);
// opening an admin link: fetch the admin code at once, alongside the data
if (location.hash.startsWith('#/admin')) loadAdmin();
function Boot() {
  const [size, setSize] = useState(0);
  useEffect(() => {
    const on = (e: Event) => setSize((e as CustomEvent<number>).detail);
    window.addEventListener(LOADING_EVENT, on);
    return () => window.removeEventListener(LOADING_EVENT, on);
  }, []);
  return <div className="boot"><span className="logo-sq">P</span><p>Loading…{size > 0 && <><br /><small className="muted">{(size / 1e6).toFixed(1)} MB received</small></>}</p></div>;
}
import SiteLayout from './catalog/SiteLayout';
import GuidesPage, { GuideDetail } from './catalog/GuidesPage';
import SharedView from './catalog/SharedView';
import CustomerLogin from './catalog/CustomerLogin';
import Catalog, { CategoryPage } from './catalog/Catalog';

export default function App() {
  const st = useStatus();
  const wantMode = useLocation().pathname.startsWith('/admin') ? 'staff' : 'customer';
  // the route can change a moment before the data for it starts loading: wait, so signed-in staff are not sent to the sign-in page
  if (!st.ready || st.mode !== wantMode) return <Boot />;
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
      <Route path="/admin/*" element={<Suspense fallback={<Boot />}><AdminApp /></Suspense>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
