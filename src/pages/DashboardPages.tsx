import { sendPasswordResetEmail } from 'firebase/auth';
import {
  CreditCard,
  Download,
  Film,
  Globe,
  LogOut,
  Plus,
  Settings,
  Trash2,
  User as UserIcon,
  Video,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useApp } from '../context/AppContext';
import {
  auth,
  deleteUserGeneration,
  fetchUserGenerations,
  fetchUserTransactions,
  updateUserProfileFields,
} from '../lib/firebase';
import type { GenerationRecord, PageRoute, TransactionRecord } from '../types/app';

function WorkspaceTabs({ active }: { active: PageRoute }) {
  const { t, navigate, isAdminUser } = useApp();
  const items: { route: PageRoute; label: string }[] = [
    { route: 'dashboard', label: t('navDashboard') },
    { route: 'my-videos', label: t('navMyVideos') },
    { route: 'billing', label: t('billingCredits') },
    { route: 'profile', label: t('profileSettings') },
  ];
  if (isAdminUser) {
    items.push({ route: 'admin', label: t('navAdmin') });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
      {items.map((item) => (
        <button
          key={item.route}
          type="button"
          onClick={() => navigate(item.route)}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
            active === item.route
              ? 'bg-[#7C3AED] text-white'
              : 'border border-white/10 bg-[#111827] text-slate-300 hover:text-white'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function RequireAuthGate() {
  const { authReady, firebaseUser, navigate, t, lang } = useApp();
  if (!authReady) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-400">
        {lang === 'ar' ? 'جارٍ التحقق من الجلسة...' : 'Loading account...'}
      </div>
    );
  }
  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">
          {lang === 'ar' ? 'تسجيل الدخول مطلوب' : 'Sign In Required'}
        </h1>
        <p className="text-sm text-slate-400">
          {lang === 'ar'
            ? 'يرجى تسجيل الدخول للوصول إلى لوحة التحكم وفيديوهاتك.'
            : 'Please sign in to access your Videos AI dashboard and generated videos.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9]"
        >
          {t('signIn')}
        </button>
      </div>
    );
  }
  return null;
}

export function DashboardPage() {
  const { t, lang, firebaseUser, userProfile, navigate } = useApp();
  const [videos, setVideos] = useState<GenerationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    fetchUserGenerations(firebaseUser.uid)
      .then((list) => setVideos(list))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const gate = RequireAuthGate();
  if (gate) return gate;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <WorkspaceTabs active="dashboard" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {t('welcomeBack')}, {userProfile?.name || 'Creator'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{userProfile?.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('generator')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] min-h-[42px]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('quickGenerate')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('pricing')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-4 py-2.5 text-sm font-medium text-white hover:border-[#06B6D4] min-h-[42px]"
          >
            <CreditCard className="h-4 w-4 text-[#06B6D4]" />
            <span>{t('upgradePlan')}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-slate-400">{t('availableCredits')}</div>
          <div className="font-mono-nums text-3xl font-bold text-[#06B6D4]">{userProfile?.credits ?? 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-slate-400">{t('currentPlan')}</div>
          <div className="text-2xl font-bold text-white uppercase">{userProfile?.subscriptionPlan || 'free'}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-slate-400">{t('totalVideos')}</div>
          <div className="font-mono-nums text-3xl font-bold text-white">{videos.length}</div>
        </div>
      </div>

      {/* Recent Generations */}
      <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{t('recentGenerations')}</h2>
          <button
            type="button"
            onClick={() => navigate('my-videos')}
            className="text-xs font-medium text-[#06B6D4] hover:text-white"
          >
            {t('navMyVideos')} →
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 py-6">{lang === 'ar' ? 'جارٍ التحميل...' : 'Loading generations...'}</p>
        ) : videos.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Film className="h-9 w-9 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400">
              {lang === 'ar' ? 'لم تقم بإنشاء أي فيديو بعد.' : 'You have not generated any videos yet.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('generator')}
              className="rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white"
            >
              {t('startCreating')}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {videos.slice(0, 6).map((v) => (
              <div key={v.generationId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-white truncate">{v.prompt}</p>
                  <p className="text-xs text-slate-400">
                    {v.generationMode} · {v.model} · <span className="font-mono-nums">{v.aspectRatio}</span> ·{' '}
                    <span className="font-mono-nums">{v.status}</span>
                  </p>
                </div>
                {v.outputVideoUrl && (
                  <a
                    href={v.outputVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#06B6D4] hover:border-[#06B6D4] shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('downloadVideo')}</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MyVideosPage() {
  const { t, lang, firebaseUser, navigate, pushToast } = useApp();
  const [videos, setVideos] = useState<GenerationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = () => {
    if (!firebaseUser) return;
    setLoading(true);
    fetchUserGenerations(firebaseUser.uid)
      .then((list) => setVideos(list))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [firebaseUser]);

  const gate = RequireAuthGate();
  if (gate) return gate;

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteUserGeneration(deleteId);
      setVideos((prev) => prev.filter((v) => v.generationId !== deleteId));
      pushToast('success', lang === 'ar' ? 'تم حذف الفيديو.' : 'Video deleted.');
    } catch {
      pushToast('error', 'Failed to delete video.');
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <WorkspaceTabs active="my-videos" />

      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-white">{t('navMyVideos')}</h1>
        <button
          type="button"
          onClick={() => navigate('generator')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
        >
          <Plus className="h-4 w-4" />
          <span>{t('quickGenerate')}</span>
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">{lang === 'ar' ? 'جارٍ تحميل مكتبتك...' : 'Loading your videos...'}</p>
      ) : videos.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111827] p-12 text-center space-y-3">
          <Video className="h-10 w-10 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">
            {lang === 'ar' ? 'مكتبتك فارغة حالياً.' : 'Your video library is empty.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('generator')}
            className="rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white"
          >
            {t('startCreating')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <article key={v.generationId} className="rounded-xl border border-white/10 bg-[#111827] overflow-hidden flex flex-col justify-between">
              <div className="aspect-video w-full bg-[#080B14] flex items-center justify-center">
                {v.outputVideoUrl ? (
                  <video src={v.outputVideoUrl} controls playsInline className="h-full w-full object-contain" />
                ) : v.inputImageUrl ? (
                  <img
                    src={v.inputImageUrl}
                    alt={v.prompt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-70"
                  />
                ) : (
                  <Film className="h-8 w-8 text-slate-600" />
                )}
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">
                    {v.model} · <span className="font-mono-nums">{v.aspectRatio}</span> ·{' '}
                    <span className="font-mono-nums">{v.status}</span>
                  </div>
                  <p className="text-sm text-slate-200 line-clamp-2">{v.prompt}</p>
                  {v.errorMessage && <p className="text-xs text-red-400 line-clamp-2">{v.errorMessage}</p>}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  {v.outputVideoUrl ? (
                    <a
                      href={v.outputVideoUrl}
                      download={`videos-ai-${v.generationId}.mp4`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06B6D4] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t('downloadVideo')}</span>
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500 font-mono-nums">{v.creditsReserved} cr</span>
                  )}

                  {(v.status === 'completed' || v.status === 'failed') && (
                    <button
                      type="button"
                      onClick={() => setDeleteId(v.generationId)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t('deleteVideo')}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        destructive
        title={lang === 'ar' ? 'حذف الفيديو؟' : 'Delete Video?'}
        description={
          lang === 'ar'
            ? 'سيتم حذف سجل الفيديو نهائياً من مكتبتك.'
            : 'This will permanently remove this generation from your My Videos library.'
        }
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}

export function ProfilePage() {
  const { t, lang, setLang, firebaseUser, userProfile, logout, pushToast } = useApp();
  const [name, setName] = useState(userProfile?.name || '');
  const [profileImage, setProfileImage] = useState(userProfile?.profileImage || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name);
      setProfileImage(userProfile.profileImage || '');
    }
  }, [userProfile]);

  const gate = RequireAuthGate();
  if (gate) return gate;

  const handleSave = async () => {
    if (!firebaseUser || !name.trim()) return;
    setSaving(true);
    try {
      await updateUserProfileFields(firebaseUser.uid, {
        name: name.trim(),
        ...(profileImage.trim() ? { profileImage: profileImage.trim() } : {}),
        preferredLang: lang,
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث بيانات الملف الشخصي.' : 'Profile updated.');
    } catch {
      pushToast('error', 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!firebaseUser?.email) return;
    try {
      await sendPasswordResetEmail(auth, firebaseUser.email);
      pushToast('success', lang === 'ar' ? 'تم إرسال رابط تغيير كلمة المرور.' : 'Password reset email sent.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <WorkspaceTabs active="profile" />

      <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-6">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4">
          <UserIcon className="h-5 w-5 text-[#06B6D4]" />
          <h1 className="font-display text-xl font-bold text-white">{t('profileSettings')}</h1>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">{lang === 'ar' ? 'الاسم' : 'Display Name'}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white min-h-[42px]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
            <input
              type="email"
              disabled
              value={userProfile?.email || ''}
              className="w-full rounded-lg border border-white/10 bg-[#080B14]/60 px-3 py-2.5 text-sm text-slate-400 min-h-[42px]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-slate-300">
              {lang === 'ar' ? 'رابط الصورة الشخصية (اختياري)' : 'Profile Image URL (optional)'}
            </label>
            <input
              type="url"
              value={profileImage}
              onChange={(e) => setProfileImage(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white min-h-[42px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white"
          >
            <Globe className="h-4 w-4 text-[#06B6D4]" />
            <span>{lang === 'en' ? 'Switch to العربية (RTL)' : 'Switch to English (LTR)'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleResetPassword}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              {t('saveChanges')}
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4 flex justify-end">
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-lg border border-red-500/35 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function BillingPage() {
  const { t, lang, firebaseUser, userProfile, navigate } = useApp();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    fetchUserTransactions(firebaseUser.uid)
      .then((list) => setTransactions(list))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const gate = RequireAuthGate();
  if (gate) return gate;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <WorkspaceTabs active="billing" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-2">
          <div className="text-xs text-slate-400">{t('availableCredits')}</div>
          <div className="font-mono-nums text-3xl font-bold text-[#06B6D4]">{userProfile?.credits ?? 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111827] p-6 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">{t('currentPlan')}</div>
            <div className="text-2xl font-bold text-white uppercase">{userProfile?.subscriptionPlan || 'free'}</div>
          </div>
          <button
            type="button"
            onClick={() => navigate('pricing')}
            className="rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
          >
            {t('upgradePlan')}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">{t('transactionHistory')}</h2>
        {loading ? (
          <p className="text-sm text-slate-400">{lang === 'ar' ? 'جارٍ التحميل...' : 'Loading transactions...'}</p>
        ) : transactions.length === 0 ? (
          <p className="text-sm text-slate-400">{lang === 'ar' ? 'لا توجد معاملات بعد.' : 'No transactions recorded yet.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="py-2.5 pe-4 font-medium text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                  <th className="py-2.5 pe-4 font-medium text-start">{lang === 'ar' ? 'الوصف' : 'Description'}</th>
                  <th className="py-2.5 pe-4 font-medium text-end">{lang === 'ar' ? 'الكمية' : 'Credits'}</th>
                  <th className="py-2.5 font-medium text-end">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {transactions.map((tx) => (
                  <tr key={tx.transactionId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pe-4 text-xs text-slate-300">{tx.type}</td>
                    <td className="py-3 pe-4 text-slate-200">{tx.description}</td>
                    <td
                      className={`py-3 pe-4 text-end font-mono-nums font-semibold ${
                        tx.amount >= 0 ? 'text-emerald-400' : 'text-slate-200'
                      }`}
                    >
                      {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                    </td>
                    <td className="py-3 text-end text-xs text-slate-400">{tx.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
