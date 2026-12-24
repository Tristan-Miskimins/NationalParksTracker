import { useEffect, useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import { ToastProvider, Icon } from './components/ui';
import MapPage from './pages/MapPage';
import ParksPage from './pages/ParksPage';
import ParkDetail from './pages/ParkDetail';
import ForestsPage from './pages/ForestsPage';
import ForestDetail from './pages/ForestDetail';
import VisitEditor from './pages/VisitEditor';
import PassportPage from './pages/PassportPage';
import PlanPage from './pages/PlanPage';
import AuthPage from './pages/AuthPage';
import { GalleryPage, SettingsPage, YearReviewPage, YouPage } from './pages/YouPage';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Shell() {
  const s = useStore();
  const [skip, setSkip] = useState(() => { try { return !!localStorage.getItem('pp-skip-auth'); } catch { return false; } });
  if (!s.ready) return <div className="splash"><div><div className="eyebrow">Park Passport</div><h1 style={{ marginTop: 8 }}>★</h1></div></div>;
  if (s.cloudEnabled && !s.user && !skip) return <AuthPage onSkip={() => { try { localStorage.setItem('pp-skip-auth', '1'); } catch { /* ignore */ } setSkip(true); }} />;
  return (
    <div className="app">
      <ScrollTop />
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/parks" element={<ParksPage />} />
        <Route path="/park/:id" element={<ParkDetail />} />
        <Route path="/park/:id/visit/new" element={<VisitEditor />} />
        <Route path="/park/:id/visit/:vid" element={<VisitEditor />} />
        <Route path="/forests" element={<ForestsPage />} />
        <Route path="/forest/:id" element={<ForestDetail />} />
        <Route path="/forest/:id/visit/new" element={<VisitEditor />} />
        <Route path="/forest/:id/visit/:vid" element={<VisitEditor />} />
        <Route path="/passport" element={<PassportPage />} />
        <Route path="/plan" element={<PlanPage />} />
        <Route path="/you" element={<YouPage />} />
        <Route path="/you/year" element={<YearReviewPage />} />
        <Route path="/you/gallery" element={<GalleryPage />} />
        <Route path="/you/settings" element={<SettingsPage />} />
        <Route path="*" element={<MapPage />} />
      </Routes>
      <nav className="tabbar">
        <NavLink to="/" end><Icon.map />Map</NavLink>
        <NavLink to="/parks"><Icon.list />Parks</NavLink>
        <NavLink to="/forests"><Icon.tree />Forests</NavLink>
        <NavLink to="/passport"><Icon.passport />Passport</NavLink>
        <NavLink to="/plan"><Icon.compass />Plan</NavLink>
        <NavLink to="/you"><Icon.user />You</NavLink>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <StoreProvider>
        <ToastProvider>
          <Shell />
        </ToastProvider>
      </StoreProvider>
    </HashRouter>
  );
}
