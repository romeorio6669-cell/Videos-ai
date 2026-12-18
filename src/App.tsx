import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPages } from './pages/AuthPages';
import { BillingPage, DashboardPage, MyVideosPage, ProfilePage } from './pages/DashboardPages';
import { ExplorePage } from './pages/ExplorePage';
import { GeneratorPage } from './pages/GeneratorPage';
import { HomePage, type ShowcasePreset } from './pages/HomePage';
import { LegalPage } from './pages/LegalPages';
import { PricingPage } from './pages/PricingPage';

function AppShell() {
  const { route, navigate } = useApp();
  const [selectedPreset, setSelectedPreset] = useState<ShowcasePreset | null>(null);

  const handleSelectPreset = (preset: ShowcasePreset) => {
    setSelectedPreset(preset);
    navigate('generator');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080B14] text-white">
      <Navbar />
      <main className="flex-1">
        {route === 'home' && <HomePage onSelectPreset={handleSelectPreset} />}
        {route === 'generator' && (
          <GeneratorPage initialPreset={selectedPreset} onClearPreset={() => setSelectedPreset(null)} />
        )}
        {route === 'explore' && <ExplorePage onSelectPreset={handleSelectPreset} />}
        {route === 'pricing' && <PricingPage />}
        {route === 'login' && <AuthPages initialMode="login" />}
        {route === 'signup' && <AuthPages initialMode="signup" />}
        {route === 'dashboard' && <DashboardPage />}
        {route === 'my-videos' && <MyVideosPage />}
        {route === 'profile' && <ProfilePage />}
        {route === 'billing' && <BillingPage />}
        {route === 'admin' && <AdminPage />}
        {route === 'terms' && <LegalPage type="terms" />}
        {route === 'privacy' && <LegalPage type="privacy" />}
        {route === 'acceptable-use' && <LegalPage type="acceptable-use" />}
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
