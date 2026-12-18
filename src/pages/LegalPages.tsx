import { useApp } from '../context/AppContext';

export function LegalPage({ type }: { type: 'terms' | 'privacy' | 'acceptable-use' }) {
  const { lang, navigate } = useApp();

  const content = {
    terms: {
      title: lang === 'ar' ? 'شروط الخدمة' : 'Terms of Service',
      sections:
        lang === 'ar'
          ? [
              {
                heading: '1. استخدام منصة Videos AI',
                body: 'باستخدامك لمنصة Videos AI فإنك توافق على استخدام خدمات إنشاء الفيديو بالذكاء الاصطناعي وفقاً للقوانين المعمول بها وسياسة الاستخدام المقبول.',
              },
              {
                heading: '2. الرصيد والاشتراكات',
                body: 'تُستهلك الأرصدة لكل طلب توليد فيديو ناجح. في حال فشل المعالجة يتم إرجاع الرصيد المحجوز تلقائياً إلى حسابك.',
              },
              {
                heading: '3. حقوق الملكية الفكرية',
                body: 'تحتفظ بملكية النصوص والصور التي ترفعها، ويجب أن تمتلك الصلاحية القانونية الكاملة لأي صورة تقوم بتحريكها.',
              },
            ]
          : [
              {
                heading: '1. Platform Usage',
                body: 'By accessing Videos AI, you agree to generate synthetic video content responsibly and in full compliance with applicable laws and our Acceptable Use Policy.',
              },
              {
                heading: '2. Credits & Subscriptions',
                body: 'Credits are reserved upon job submission and deducted upon successful rendering. Failed jobs automatically release reserved credits back to your balance.',
              },
              {
                heading: '3. Content Ownership & Permissions',
                body: 'You retain responsibility for all prompts and uploaded images. Uploading likenesses of individuals without explicit consent is strictly prohibited.',
              },
            ],
    },
    privacy: {
      title: lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy',
      sections:
        lang === 'ar'
          ? [
              {
                heading: '1. البيانات التي نجمعها',
                body: 'نجمع بيانات الحساب الأساسية (الاسم والبريد الإلكتروني) وسجل الفيديوهات والمعاملات لتقديم الخدمة وحماية الرصيد.',
              },
              {
                heading: '2. عزل البيانات والأمان',
                body: 'لا يمكن لأي مستخدم آخر قراءة بياناتك الخاصة أو رصيدك أو فيديوهاتك غير المنشورة، وتُحمى جميع المفاتيح البرمجية على الخادم فقط.',
              },
            ]
          : [
              {
                heading: '1. Data We Collect',
                body: 'Videos AI stores your account email, display name, credit balance, transaction ledger, and generation metadata inside secured Firestore collections.',
              },
              {
                heading: '2. Access Isolation & Security',
                body: 'Strict Firestore rules prevent other users from reading your private profile, credits, or private renders. Provider API keys remain strictly server-side.',
              },
            ],
    },
    'acceptable-use': {
      title: lang === 'ar' ? 'سياسة الاستخدام المقبول والسلامة' : 'Acceptable Use & AI Safety Policy',
      sections:
        lang === 'ar'
          ? [
              {
                heading: '1. المحتوى المحظور',
                body: 'يُمنع منعاً باتاً إنشاء محتوى غير قانوني، أو استغلال القاصرين، أو التزييف العميق غير المصرح به، أو المحتوى العنيف أو التشهيري.',
              },
              {
                heading: '2. إذن تحريك صور الأشخاص',
                body: 'يلزم تأكيد امتلاك الإذن الصريح قبل رفع وتحريك صور أي شخص. يمكن للمستخدمين الإبلاغ عن أي محتوى مخالف لمراجعته فوراً.',
              },
            ]
          : [
              {
                heading: '1. Prohibited Content',
                body: 'Generating illegal content, CSAM, non-consensual deepfakes, harassment, hate speech, or dangerous weapon instructions is strictly banned and blocked server-side.',
              },
              {
                heading: '2. Likeness Permission & Abuse Reporting',
                body: 'Users must confirm explicit permission before animating images of other people. Community showcases include a Report button for immediate administrative review.',
              },
            ],
    },
  }[type];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-8">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs text-[#06B6D4]">Videos AI · Legal & Safety</p>
        <h1 className="font-display text-3xl font-bold text-white">{content.title}</h1>
      </div>

      <div className="space-y-6">
        {content.sections.map((sec, i) => (
          <section key={i} className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-2">
            <h2 className="text-lg font-semibold text-white">{sec.heading}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>

      <button
        type="button"
        onClick={() => navigate('home')}
        className="rounded-lg border border-white/15 bg-[#111827] px-4 py-2 text-sm text-white hover:border-[#06B6D4]"
      >
        {lang === 'ar' ? 'العودة إلى الرئيسية' : 'Back to Home'}
      </button>
    </div>
  );
}
