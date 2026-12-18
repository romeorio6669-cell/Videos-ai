import { AlertCircle, CheckCircle2, Database, RefreshCw, Shield } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  adminAdjustUserCredits,
  adminFetchAllData,
  adminSaveModel,
  adminSavePlan,
  adminSaveSettings,
  adminSeedCatalog,
} from '../lib/firebase';
import type { AIModel, AbuseReport, GenerationRecord, PlanId, PricingPlan, SiteSettings, TransactionRecord, UserProfile } from '../types/app';

export function AdminPage() {
  const { t, lang, firebaseUser, isAdminUser, models, plans, siteSettings, refreshCatalog, pushToast } = useApp();
  const [tab, setTab] = useState<'overview' | 'models' | 'plans' | 'users' | 'jobs' | 'settings'>('overview');
  const [verifiedServerAdmin, setVerifiedServerAdmin] = useState<boolean | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [generations, setGenerations] = useState<GenerationRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [editableModels, setEditableModels] = useState<AIModel[]>([]);
  const [editablePlans, setEditablePlans] = useState<PricingPlan[]>([]);
  const [editableSettings, setEditableSettings] = useState<SiteSettings>(siteSettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setEditableModels(models);
  }, [models]);

  useEffect(() => {
    setEditablePlans(plans);
  }, [plans]);

  useEffect(() => {
    setEditableSettings(siteSettings);
  }, [siteSettings]);

  const loadAdminData = async () => {
    if (!firebaseUser || !isAdminUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const statusRes = await fetch('/api/admin/system-status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setVerifiedServerAdmin(statusRes.ok);

      if (statusRes.ok) {
        const data = await adminFetchAllData();
        setUsers(data.users);
        setGenerations(data.generations);
        setTransactions(data.transactions);
        setReports(data.reports);
      }
    } catch {
      setVerifiedServerAdmin(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, [firebaseUser, isAdminUser]);

  if (!firebaseUser || !isAdminUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-3">
        <Shield className="h-10 w-10 text-red-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">
          {lang === 'ar' ? 'وصول مقتصر على الإدارة' : 'Admin Access Required'}
        </h1>
        <p className="text-sm text-slate-400">
          {lang === 'ar'
            ? 'يتم التحقق من صلاحيات الإدارة على الخادم وقواعد Firestore.'
            : 'Administrator privileges are verified server-side and via Firestore security rules.'}
        </p>
      </div>
    );
  }

  const failedJobs = generations.filter((g) => g.status === 'failed');
  const completedJobs = generations.filter((g) => g.status === 'completed');
  const estimatedProviderUsd = completedJobs.reduce((sum, job) => {
    const m = models.find((item) => item.modelId === job.model);
    return sum + (m?.providerCostUsd || 0);
  }, 0);

  const handleSeedCatalog = async () => {
    try {
      await adminSeedCatalog(editableModels, editablePlans, editableSettings);
      await refreshCatalog();
      pushToast('success', lang === 'ar' ? 'تمت مزامنة النماذج والباقات مع Firestore.' : 'Catalog synced to Firestore.');
    } catch {
      pushToast('error', 'Failed to seed catalog to Firestore.');
    }
  };

  const handleSaveModel = async (m: AIModel) => {
    try {
      await adminSaveModel(m);
      await refreshCatalog();
      pushToast('success', `${m.name} updated.`);
    } catch {
      pushToast('error', `Failed to save ${m.name}.`);
    }
  };

  const handleSavePlan = async (p: PricingPlan) => {
    try {
      await adminSavePlan(p);
      await refreshCatalog();
      pushToast('success', `${p.name} plan updated.`);
    } catch {
      pushToast('error', `Failed to save ${p.name}.`);
    }
  };

  const handleAdjustUser = async (u: UserProfile, nextCredits: number, nextPlan: PlanId) => {
    try {
      await adminAdjustUserCredits({
        targetUserId: u.userId,
        newCredits: nextCredits,
        newPlan: nextPlan,
        deltaAmount: nextCredits - u.credits,
      });
      await loadAdminData();
      pushToast('success', `Updated ${u.email}`);
    } catch {
      pushToast('error', `Failed to update ${u.email}`);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await adminSaveSettings(editableSettings);
      await refreshCatalog();
      pushToast('success', lang === 'ar' ? 'تم حفظ إعدادات الموقع.' : 'Site settings saved.');
    } catch {
      pushToast('error', 'Failed to save site settings.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{t('adminConsole')}</h1>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
            {verifiedServerAdmin ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Server-verified admin ({firebaseUser.email})</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                <span>Checking server admin verification...</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSeedCatalog}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-3.5 py-2 text-xs font-medium text-white hover:border-[#06B6D4]"
          >
            <Database className="h-3.5 w-3.5 text-[#06B6D4]" />
            <span>{lang === 'ar' ? 'حفظ الكتالوج الافتراضي' : 'Sync Catalog to Firestore'}</span>
          </button>
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Admin Sub-Nav */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['overview', lang === 'ar' ? 'نظرة عامة' : 'Overview'],
            ['models', lang === 'ar' ? 'النماذج' : 'AI Models'],
            ['plans', lang === 'ar' ? 'الباقات' : 'Plans'],
            ['users', lang === 'ar' ? 'المستخدمون' : 'Users'],
            ['jobs', lang === 'ar' ? 'العمليات والفاشلة' : 'Jobs & Ledger'],
            ['settings', lang === 'ar' ? 'إعدادات الموقع' : 'Site Settings'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium min-h-[38px] ${
              tab === id ? 'bg-[#7C3AED] text-white' : 'border border-white/10 bg-[#111827] text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading admin metrics...</p>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'المستخدمون المسجلون' : 'Registered Users'}</div>
                  <div className="font-mono-nums text-3xl font-bold text-white">{users.length}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'إجمالي الفيديوهات' : 'Total Generations'}</div>
                  <div className="font-mono-nums text-3xl font-bold text-[#06B6D4]">{generations.length}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'الطلبات الفاشلة' : 'Failed Jobs'}</div>
                  <div className="font-mono-nums text-3xl font-bold text-red-400">{failedJobs.length}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-1">
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'التكلفة التقديرية للمزود' : 'Est. Provider Cost'}</div>
                  <div className="font-mono-nums text-3xl font-bold text-white">${estimatedProviderUsd.toFixed(2)}</div>
                </div>
              </div>

              {reports.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
                  <h2 className="text-base font-semibold text-white">Safety Reports ({reports.length})</h2>
                  <div className="divide-y divide-white/10 text-sm">
                    {reports.map((r) => (
                      <div key={r.reportId} className="py-2.5 flex justify-between gap-4">
                        <span className="text-slate-200">{r.reason}</span>
                        <span className="font-mono-nums text-xs text-slate-400">{r.generationId} · {r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'models' && (
            <div className="space-y-4">
              {editableModels.map((m, idx) => (
                <div key={m.modelId} className="rounded-xl border border-white/10 bg-[#111827] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4 space-y-1">
                    <div className="font-semibold text-white">{m.name}</div>
                    <div className="text-xs text-slate-400 font-mono">{m.endpoint}</div>
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-slate-400">Credit Cost</label>
                    <input
                      type="number"
                      min={1}
                      value={m.creditCost}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 1;
                        setEditableModels((prev) => prev.map((x, i) => (i === idx ? { ...x, creditCost: val } : x)));
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-1.5 text-sm text-white font-mono-nums"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-slate-400">Provider Cost ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={m.providerCostUsd}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setEditableModels((prev) => prev.map((x, i) => (i === idx ? { ...x, providerCostUsd: val } : x)));
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-1.5 text-sm text-white font-mono-nums"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={m.enabled}
                      onChange={(e) =>
                        setEditableModels((prev) => prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                    <span className="text-xs text-slate-200">{m.enabled ? 'Enabled' : 'Disabled'}</span>
                  </div>
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveModel(editableModels[idx])}
                      className="rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'plans' && (
            <div className="space-y-4">
              {editablePlans.map((p, idx) => (
                <div key={p.planId} className="rounded-xl border border-white/10 bg-[#111827] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-3">
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="text-xs text-slate-400">{p.planId}</div>
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-slate-400">USD / mo</label>
                    <input
                      type="number"
                      min={0}
                      value={p.monthlyPriceUsd}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setEditablePlans((prev) => prev.map((x, i) => (i === idx ? { ...x, monthlyPriceUsd: val } : x)));
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-1.5 text-sm text-white font-mono-nums"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-slate-400">EGP / mo</label>
                    <input
                      type="number"
                      min={0}
                      value={p.monthlyPriceEgp}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setEditablePlans((prev) => prev.map((x, i) => (i === idx ? { ...x, monthlyPriceEgp: val } : x)));
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-1.5 text-sm text-white font-mono-nums"
                    />
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="text-xs text-slate-400">Monthly Credits</label>
                    <input
                      type="number"
                      min={0}
                      value={p.monthlyCredits}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setEditablePlans((prev) => prev.map((x, i) => (i === idx ? { ...x, monthlyCredits: val } : x)));
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-1.5 text-sm text-white font-mono-nums"
                    />
                  </div>
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSavePlan(editablePlans[idx])}
                      className="rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'users' && (
            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-2.5 pe-4 text-start">User</th>
                    <th className="py-2.5 pe-4 text-start">Plan</th>
                    <th className="py-2.5 pe-4 text-end">Credits</th>
                    <th className="py-2.5 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {users.map((u) => (
                    <AdminUserRow key={u.userId} user={u} onSave={handleAdjustUser} />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'jobs' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
                <h2 className="text-base font-semibold text-white">Failed & Recent Jobs ({generations.length})</h2>
                <div className="divide-y divide-white/10 max-h-[420px] overflow-y-auto">
                  {generations.map((g) => (
                    <div key={g.generationId} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 font-mono">{g.model}</span>
                        <span className={g.status === 'failed' ? 'text-red-400' : 'text-emerald-400'}>{g.status}</span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">{g.prompt}</p>
                      {g.errorMessage && <p className="text-xs text-red-300">{g.errorMessage}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
                <h2 className="text-base font-semibold text-white">Platform Transactions ({transactions.length})</h2>
                <div className="divide-y divide-white/10 max-h-[420px] overflow-y-auto">
                  {transactions.map((tx) => (
                    <div key={tx.transactionId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-white truncate">{tx.description}</div>
                        <div className="text-slate-500">{tx.type} · {tx.userId}</div>
                      </div>
                      <span className="font-mono-nums font-semibold text-slate-200 shrink-0">
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 max-w-2xl space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Site Name</label>
                <input
                  type="text"
                  value={editableSettings.siteName}
                  onChange={(e) => setEditableSettings({ ...editableSettings, siteName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">Default Welcome Credits</label>
                <input
                  type="number"
                  min={0}
                  value={editableSettings.defaultFreeCredits}
                  onChange={(e) =>
                    setEditableSettings({ ...editableSettings, defaultFreeCredits: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2 text-sm text-white font-mono-nums"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={editableSettings.allowSignups}
                  onChange={(e) => setEditableSettings({ ...editableSettings, allowSignups: e.target.checked })}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                <span>Allow New User Signups</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={editableSettings.maintenanceMode}
                  onChange={(e) => setEditableSettings({ ...editableSettings, maintenanceMode: e.target.checked })}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                <span>Maintenance Mode (Pause Generations)</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={editableSettings.requirePermissionCheckbox}
                  onChange={(e) =>
                    setEditableSettings({ ...editableSettings, requirePermissionCheckbox: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                <span>Require Image Rights Permission Confirmation</span>
              </label>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
              >
                {t('saveChanges')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AdminUserRow({
  user,
  onSave,
}: {
  user: UserProfile;
  onSave: (user: UserProfile, credits: number, plan: PlanId) => void;
}) {
  const [credits, setCredits] = useState(user.credits);
  const [plan, setPlan] = useState<PlanId>(user.subscriptionPlan);

  return (
    <tr>
      <td className="py-3 pe-4">
        <div className="text-white font-medium">{user.name}</div>
        <div className="text-xs text-slate-400">{user.email}</div>
      </td>
      <td className="py-3 pe-4">
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value as PlanId)}
          className="rounded-md border border-white/15 bg-[#080B14] px-2 py-1 text-xs text-white"
        >
          <option value="free">free</option>
          <option value="starter">starter</option>
          <option value="pro">pro</option>
          <option value="premium">premium</option>
        </select>
      </td>
      <td className="py-3 pe-4 text-end">
        <input
          type="number"
          min={0}
          value={credits}
          onChange={(e) => setCredits(Number(e.target.value) || 0)}
          className="w-24 rounded-md border border-white/15 bg-[#080B14] px-2 py-1 text-end text-xs text-white font-mono-nums"
        />
      </td>
      <td className="py-3 text-end">
        <button
          type="button"
          onClick={() => onSave(user, credits, plan)}
          className="rounded-md bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#6D28D9]"
        >
          Apply
        </button>
      </td>
    </tr>
  );
}
