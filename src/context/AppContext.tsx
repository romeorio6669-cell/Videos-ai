import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  ensureUserDocument,
  fetchFirestoreCatalog,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import { TRANSLATIONS } from '../lib/i18n';
import type {
  AIModel,
  IntegrationsStatus,
  Lang,
  PageRoute,
  PricingPlan,
  SiteSettings,
  ToastMessage,
  UserProfile,
} from '../types/app';

const ADMIN_EMAIL = 'romeorio6669@gmail.com';

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
  route: PageRoute;
  navigate: (route: PageRoute) => void;
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isAdminUser: boolean;
  models: AIModel[];
  plans: PricingPlan[];
  siteSettings: SiteSettings;
  integrations: IntegrationsStatus;
  refreshCatalog: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  logout: () => Promise<void>;
}

const DEFAULT_SETTINGS_CLIENT: SiteSettings = {
  settingId: 'site',
  siteName: 'Videos AI',
  allowSignups: true,
  maintenanceMode: false,
  requirePermissionCheckbox: true,
  defaultFreeCredits: 20,
};

const AppContext = createContext<AppContextValue | null>(null);

function parseRouteFromHash(): PageRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  const valid: PageRoute[] = [
    'home',
    'generator',
    'explore',
    'pricing',
    'login',
    'signup',
    'dashboard',
    'my-videos',
    'profile',
    'billing',
    'admin',
    'terms',
    'privacy',
    'acceptable-use',
  ];
  return (valid.includes(hash as PageRoute) ? hash : 'home') as PageRoute;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('videos_ai_lang');
    return saved === 'ar' ? 'ar' : 'en';
  });
  const [route, setRoute] = useState<PageRoute>(() => parseRouteFromHash());
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [models, setModels] = useState<AIModel[]>([]);
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SETTINGS_CLIENT);
  const [integrations, setIntegrations] = useState<IntegrationsStatus>({
    falConfigured: false,
    paymob: { configured: false, missingVars: [] },
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem('videos_ai_lang', next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    window.location.hash = nextRoute === 'home' ? '' : `#/${nextRoute}`;
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const t = useCallback(
    (key: string) => {
      return TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;
    },
    [lang]
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const [apiRes, fsCatalog] = await Promise.all([
        fetch('/api/catalog').then((r) => (r.ok ? r.json() : null)),
        fetchFirestoreCatalog(),
      ]);

      const baseModels: AIModel[] = apiRes?.models || [];
      const basePlans: PricingPlan[] = apiRes?.plans || [];

      if (fsCatalog.models.length > 0) {
        const map = new Map(baseModels.map((m) => [m.modelId, m]));
        fsCatalog.models.forEach((m) => map.set(m.modelId, m));
        setModels(Array.from(map.values()));
      } else {
        setModels(baseModels);
      }

      if (fsCatalog.plans.length > 0) {
        const pMap = new Map(basePlans.map((p) => [p.planId, p]));
        fsCatalog.plans.forEach((p) => pMap.set(p.planId, p));
        const order: Record<string, number> = { free: 0, starter: 1, pro: 2, premium: 3 };
        setPlans(Array.from(pMap.values()).sort((a, b) => (order[a.planId] ?? 9) - (order[b.planId] ?? 9)));
      } else {
        setPlans(basePlans);
      }

      if (fsCatalog.settings) {
        setSiteSettings(fsCatalog.settings);
      } else if (apiRes?.settings) {
        setSiteSettings(apiRes.settings);
      }

      if (apiRes?.integrations) {
        setIntegrations(apiRes.integrations);
      }
    } catch {
      // Non-fatal fallback
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserDocument({
          uid: user.uid,
          email: user.email || '',
          name: user.displayName || user.email?.split('@')[0] || 'Creator',
          profileImage: user.photoURL || undefined,
          preferredLang: lang,
        });
        setUserProfile(profile);
      } catch (err) {
        console.error('Error initializing user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, [lang]);

  // Live listener on current user's profile doc (credits & plan updates)
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const isAdminUser = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email?.toLowerCase() === ADMIN_EMAIL || userProfile?.role === 'admin')
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    navigate('home');
    pushToast('info', lang === 'ar' ? 'تم تسجيل الخروج بنجاح.' : 'Signed out successfully.');
  }, [lang, navigate, pushToast]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        route,
        navigate,
        authReady,
        firebaseUser,
        userProfile,
        isAdminUser,
        models,
        plans,
        siteSettings,
        integrations,
        refreshCatalog,
        toasts,
        pushToast,
        dismissToast,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
