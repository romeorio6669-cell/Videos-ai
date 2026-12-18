import { Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { t, lang, setLang, navigate } = useApp();

  return (
    <footer className="border-t border-white/10 bg-[#080B14] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1 space-y-3">
            <div className="text-lg font-bold font-display text-white">{t('brand')}</div>
            <p className="text-sm text-slate-400 leading-relaxed">{t('tagline')}</p>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#06B6D4]/50 hover:text-white min-h-[40px]"
            >
              <Globe className="h-4 w-4 text-[#06B6D4]" />
              <span>{lang === 'en' ? 'العربية' : 'English'}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              {lang === 'ar' ? 'المنصة' : 'Platform'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => navigate('generator')} className="hover:text-white transition-colors">
                  {t('navStudio')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('explore')} className="hover:text-white transition-colors">
                  {t('navExplore')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('pricing')} className="hover:text-white transition-colors">
                  {t('navPricing')}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              {lang === 'ar' ? 'الحساب' : 'Account'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => navigate('dashboard')} className="hover:text-white transition-colors">
                  {t('navDashboard')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('my-videos')} className="hover:text-white transition-colors">
                  {t('navMyVideos')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('billing')} className="hover:text-white transition-colors">
                  {t('billingCredits')}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              {lang === 'ar' ? 'القانونية والسلامة' : 'Legal & Safety'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button type="button" onClick={() => navigate('terms')} className="hover:text-white transition-colors">
                  {t('termsOfService')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('privacy')} className="hover:text-white transition-colors">
                  {t('privacyPolicy')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('acceptable-use')} className="hover:text-white transition-colors">
                  {t('acceptableUse')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Videos AI. {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <p>{lang === 'ar' ? 'تصميم ثنائي اللغة (العربية / الإنجليزية)' : 'English & Arabic (RTL) Workspace'}</p>
        </div>
      </div>
    </footer>
  );
}
