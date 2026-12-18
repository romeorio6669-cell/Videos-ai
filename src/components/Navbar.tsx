import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { PageRoute } from '../types/app';

export function Navbar() {
  const { t, route, navigate, firebaseUser, isAdminUser, lang, setLang } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { route: PageRoute; label: string }[] = [
    { route: 'generator', label: t('navStudio') },
    { route: 'explore', label: t('navExplore') },
    { route: 'pricing', label: t('navPricing') },
  ];

  if (firebaseUser) {
    navItems.push({ route: 'dashboard', label: t('navDashboard') });
    navItems.push({ route: 'my-videos', label: t('navMyVideos') });
  }
  if (isAdminUser) {
    navItems.push({ route: 'admin', label: t('navAdmin') });
  }

  const handleNav = (r: PageRoute) => {
    navigate(r);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080B14]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#7C3AED] rounded"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#7C3AED] shrink-0"
          >
            <rect x="2.5" y="4" width="19" height="16" rx="4" stroke="currentColor" strokeWidth="2" />
            <path d="M10 9L15.5 12L10 15V9Z" fill="#06B6D4" />
          </svg>
          <span className="font-display">{t('brand')}</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          {navItems.slice(0, 5).map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  active
                    ? 'border-[#06B6D4] text-white'
                    : 'border-transparent hover:text-white hover:border-white/25'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(firebaseUser ? 'generator' : 'login')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6D28D9] whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {firebaseUser ? t('startCreating') : t('signIn')}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/10 bg-[#111827] p-2.5 text-slate-200 hover:text-white min-h-[44px] min-w-[44px]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#111827] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full text-start rounded-lg px-3 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
                  route === item.route ? 'bg-[#7C3AED]/20 text-white' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="my-2 border-t border-white/10 pt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 min-h-[44px]"
              >
                {lang === 'en' ? 'العربية (RTL)' : 'English (LTR)'}
              </button>
              <button
                type="button"
                onClick={() => handleNav(firebaseUser ? 'generator' : 'login')}
                className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white min-h-[44px]"
              >
                {firebaseUser ? t('startCreating') : t('signIn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
