import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { SiteProvider, useSite } from './site/SiteContext.jsx';
import { DataProvider, useData } from './site/DataContext.jsx';
import { Header, Loader, Menu, PageTransition } from './components/Chrome.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Tour, { MissingJourney } from './pages/Tour.jsx';
import { Privacy, Refunds, Terms } from './pages/Legal.jsx';
import Checkout from './pages/Checkout.jsx';
import { Dashboard, Invoice, Payment, Vault } from './pages/Account.jsx';

/* old static URLs: tour.html?j=slug, index.html, legal.html */
function LegacyTour() {
  const [params] = useSearchParams();
  return <Navigate to={`/tour/${params.get('j') || ''}`} replace />;
}

function LoadError() {
  const { finishLoad, setHeaderTop } = useSite();
  useEffect(() => { setHeaderTop(() => false); finishLoad(); }, [finishLoad, setHeaderTop]);
  return (
    <main id="top">
      <section className="tmissing">
        <p className="eyebrow">Wayabout Bhutan</p>
        <h1 className="title">The valley is quiet for a moment.</h1>
        <p>We couldn’t reach our journey library. Please check that the API server is running, then refresh.</p>
      </section>
    </main>
  );
}

function Site() {
  const { status } = useData();
  if (status === 'loading') return null;   // the loader covers the screen meanwhile
  return (
    <>
      {status === 'error' ? <LoadError /> : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="/tour/:slug" element={<Tour />} />
          <Route path="/tour.html" element={<LegacyTour />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refunds" element={<Refunds />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/payment" element={<Payment />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/vault" element={<Vault />} />
          <Route path="/invoice/:ref" element={<Invoice />} />
          <Route path="/legal" element={<Navigate to="/terms" replace />} />
          <Route path="/legal.html" element={<Navigate to="/terms" replace />} />
          <Route path="*" element={<MissingJourney />} />
        </Routes>
      )}
      <Footer />
    </>
  );
}

function PublicSite() {
  return (
    <SiteProvider>
      <DataProvider>
        <Loader />
        <Header />
        <Menu />
        <Site />
        <PageTransition />
      </DataProvider>
    </SiteProvider>
  );
}

// the admin area is a separate download: public visitors never load it
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
      <Route path="*" element={<PublicSite />} />
    </Routes>
  );
}
