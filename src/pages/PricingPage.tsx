import { AlertTriangle, Check, CreditCard, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { PricingPlan } from '../types/app';

export function PricingPage() {
  const { t, lang, plans, firebaseUser, userProfile, integrations, navigate, pushToast } = useApp();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [gatewayMessage, setGatewayMessage] = useState<string | null>(null);

  const paidPlans = plans.filter((p) => p.planId !== 'free' && p.enabled);

  const handleUpgrade = async (plan: PricingPlan) => {
    setGatewayMessage(null);
    if (!firebaseUser) {
      pushToast('info', lang === 'ar' ? 'سجل الدخول أولاً لترقية باقتك.' : 'Please sign in first to upgrade your plan.');
      navigate('login');
      return;
    }

    setLoadingPlan(plan.planId);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId: plan.planId,
          userName: userProfile?.name || firebaseUser.displayName || 'Creator',
        }),
      });

      const data = (await res.json()) as {
        configured?: boolean;
        iframeUrl?: string;
        error?: string;
        missingVars?: string[];
      };

      if (!res.ok || !data.iframeUrl) {
        setGatewayMessage(
          data.error ||
            'Payment gateway credentials are not configured yet. Paid subscriptions are disabled until verified payment keys are added.'
        );
        return;
      }

      // Open verified Paymob iframe URL inside embedded checkout modal or redirect safely
      setGatewayMessage(null);
      window.location.assign(data.iframeUrl);
    } catch (err) {
      setGatewayMessage(err instanceof Error ? err.message : 'Unable to start payment session.');
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">{t('pricingTitle')}</h1>
        <p className="text-base text-slate-400">{t('pricingSubtitle')}</p>
      </div>

      {/* Honest Payment Configuration Notice */}
      {(!integrations.paymob.configured || gatewayMessage) && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-100">
            <div className="font-semibold">
              {lang === 'ar' ? 'بوابة الدفع (Paymob) غير مفعّلة بعد' : 'Payment Gateway Configuration Required (Paymob Egypt)'}
            </div>
            <p className="text-amber-200/80 leading-relaxed">
              {gatewayMessage ||
                (lang === 'ar'
                  ? `لتفعيل الاشتراكات المدفوعة تلقائياً، أضف متغيرات Paymob على الخادم: ${integrations.paymob.missingVars.join('، ')}. لا يتم تفعيل أي اشتراك مدفوع دون تأكيد دفع حقيقي.`
                  : `To enable live paid subscriptions, configure ${integrations.paymob.missingVars.join(', ')} in server secrets. Videos AI never simulates fake payment confirmations.`)}
            </p>
          </div>
        </div>
      )}

      {/* Three Subscription Cards: Starter, Pro, Premium */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {paidPlans.map((plan) => {
          const isCurrent = userProfile?.subscriptionPlan === plan.planId;
          return (
            <div
              key={plan.planId}
              className={`rounded-xl border p-6 flex flex-col justify-between space-y-6 ${
                plan.highlighted ? 'border-[#7C3AED] bg-[#111827]' : 'border-white/10 bg-[#111827]'
              }`}
            >
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-white">{lang === 'ar' ? plan.nameAr : plan.name}</h2>
                  <p className="text-xs text-slate-400">{lang === 'ar' ? plan.taglineAr : plan.tagline}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-nums text-4xl font-bold text-white">${plan.monthlyPriceUsd}</span>
                    <span className="text-sm text-slate-400">/ {lang === 'ar' ? 'شهر' : 'month'}</span>
                  </div>
                  <div className="font-mono-nums text-xs text-[#06B6D4]">
                    {plan.monthlyPriceEgp.toLocaleString()} EGP / {lang === 'ar' ? 'شهر عبر Paymob' : 'month via Paymob'}
                  </div>
                </div>

                <div className="border-y border-white/10 py-3 font-mono-nums text-sm font-semibold text-white">
                  {plan.monthlyCredits.toLocaleString()} {t('credits')} / {lang === 'ar' ? 'شهرياً' : 'monthly'}
                </div>

                <ul className="space-y-2.5 text-sm text-slate-300">
                  {(lang === 'ar' ? plan.featuresAr : plan.features).map((f, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-[#06B6D4] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || loadingPlan === plan.planId}
                onClick={() => handleUpgrade(plan)}
                className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors min-h-[44px] ${
                  isCurrent
                    ? 'border border-emerald-500/40 bg-emerald-950/25 text-emerald-300 cursor-default'
                    : plan.highlighted
                    ? 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                    : 'border border-white/15 bg-[#080B14] text-white hover:border-[#06B6D4]'
                }`}
              >
                {loadingPlan === plan.planId ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                <span>
                  {isCurrent
                    ? lang === 'ar'
                      ? 'باقتك الحالية'
                      : 'Current Plan'
                    : t('upgradePlan')}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Free Welcome Tier Note */}
      <div className="rounded-xl border border-white/10 bg-[#111827] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-white">
            {lang === 'ar' ? 'الباقة المجانية الترحيبية (20 رصيداً)' : 'Free Welcome Tier (20 Credits)'}
          </h3>
          <p className="text-sm text-slate-400">
            {lang === 'ar'
              ? 'يحصل كل مستخدم جديد تلقائياً على 20 رصيداً لتجربة تحويل النص والصورة إلى فيديو.'
              : 'Every new account starts with 20 free welcome credits to test Text-to-Video and Image-to-Video models.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(firebaseUser ? 'generator' : 'signup')}
          className="rounded-lg border border-white/15 bg-[#080B14] px-5 py-2.5 text-sm font-medium text-white hover:border-[#7C3AED] whitespace-nowrap min-h-[42px]"
        >
          {firebaseUser ? t('startCreating') : t('signUp')}
        </button>
      </div>
    </div>
  );
}
