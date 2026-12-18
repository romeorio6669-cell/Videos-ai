import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Loader2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { auth } from '../lib/firebase';

export function AuthPages({ initialMode }: { initialMode: 'login' | 'signup' }) {
  const { t, lang, navigate, pushToast, siteSettings } = useApp();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      pushToast('success', lang === 'ar' ? 'تم تسجيل الدخول بنجاح!' : 'Signed in successfully.');
      navigate('dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'signup' && !siteSettings.allowSignups) {
      setErrorMsg(lang === 'ar' ? 'التسجيل الجديد مغلق مؤقتاً.' : 'New user registrations are currently paused.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg(
          lang === 'ar'
            ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
            : 'Password reset email sent. Check your inbox.'
        );
      } else if (mode === 'signup') {
        if (password.length < 6) {
          throw new Error(lang === 'ar' ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' : 'Password must be at least 6 characters.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        pushToast('success', lang === 'ar' ? 'تم إنشاء حسابك ومنحك 20 رصيداً ترحيبياً!' : 'Account created! 20 welcome credits added.');
        navigate('dashboard');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        pushToast('success', lang === 'ar' ? 'مرحباً بعودتك!' : 'Welcome back to Videos AI.');
        navigate('dashboard');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication error.';
      if (raw.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          lang === 'ar'
            ? 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل في Firebase Console بعد. يمكنك استخدام تسجيل الدخول عبر Google أو تفعيل Email/Password من Firebase Console -> Authentication -> Sign-in method.'
            : 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use Google Sign-In below or enable Email/Password in Firebase Console.'
        );
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-xl border border-white/10 bg-[#111827] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-2xl font-bold text-white">
            {mode === 'login' ? t('signIn') : mode === 'signup' ? t('signUp') : lang === 'ar' ? 'استعادة كلمة المرور' : 'Reset Password'}
          </h1>
          <p className="text-sm text-slate-400">{t('tagline')}</p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-[#080B14] px-4 py-2.5 text-sm font-medium text-white hover:border-[#06B6D4] transition-colors min-h-[44px]"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.5 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{lang === 'ar' ? 'المتابعة باستخدام Google' : 'Continue with Google'}</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/10" />
          <span className="mx-3 text-xs text-slate-500">{lang === 'ar' ? 'أو بالبريد الإلكتروني' : 'or with email'}</span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                {lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'ar' ? 'أحمد محمد' : 'Alex Rivera'}
                className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white focus:border-[#06B6D4] focus:outline-none min-h-[42px]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white focus:border-[#06B6D4] focus:outline-none min-h-[42px]"
            />
          </div>

          {mode !== 'reset' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white focus:border-[#06B6D4] focus:outline-none min-h-[42px]"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-500/35 bg-red-950/30 p-3 text-xs text-red-200 leading-relaxed">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/30 p-3 text-xs text-emerald-200 leading-relaxed">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-50 min-h-[44px]"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            <span>
              {mode === 'login'
                ? t('signIn')
                : mode === 'signup'
                ? t('signUp')
                : lang === 'ar'
                ? 'إرسال رابط الاستعادة'
                : 'Send Reset Link'}
            </span>
          </button>
        </form>

        <div className="flex flex-col gap-2 text-center text-xs text-slate-400 border-t border-white/10 pt-4">
          {mode === 'login' && (
            <>
              <button type="button" onClick={() => setMode('reset')} className="hover:text-white">
                {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
              </button>
              <button type="button" onClick={() => setMode('signup')} className="text-[#06B6D4] hover:text-white">
                {lang === 'ar' ? 'ليس لديك حساب؟ أنشئ حساباً واحصل على 20 رصيداً' : "Don't have an account? Sign up for 20 free credits"}
              </button>
            </>
          )}
          {mode === 'signup' && (
            <button type="button" onClick={() => setMode('login')} className="text-[#06B6D4] hover:text-white">
              {lang === 'ar' ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'Already have an account? Sign in'}
            </button>
          )}
          {mode === 'reset' && (
            <button type="button" onClick={() => setMode('login')} className="text-[#06B6D4] hover:text-white">
              {lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to sign in'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
