import { ArrowRight, ChevronDown, Film, Globe, Image as ImageIcon, Play, ShieldCheck, Sliders, Video } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';

export interface ShowcasePreset {
  id: string;
  mode: 'text-to-video' | 'image-to-video';
  title: string;
  titleAr: string;
  prompt: string;
  promptAr: string;
  modelName: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  duration: number;
  image: string;
}

export const SHOWCASE_PRESETS: ShowcasePreset[] = [
  {
    id: 'apple-city',
    mode: 'text-to-video',
    title: 'Animated Apple Character in City',
    titleAr: 'شخصية تفاحة متحركة في المدينة',
    prompt:
      'A realistic cinematic video of a cute red apple character walking through a colorful city, talking and smiling, professional lighting, smooth camera movement.',
    promptAr:
      'فيديو سينمائي واقعي لشخصية تفاحة حمراء لطيفة تمشي في مدينة ملونة وتبتسم وتتحدث، إضاءة احترافية وحركة كاميرا سلسة.',
    modelName: 'Kling 1.6 Pro (Text)',
    aspectRatio: '16:9',
    duration: 5,
    image: '/src/assets/images/showcase_apple_city_1797431575075.jpg',
  },
  {
    id: 'ocean-cliffs',
    mode: 'text-to-video',
    title: 'Volcanic Sea Cliffs Drone Sweep',
    titleAr: 'تصوير جوي للمنحدرات البركانية',
    prompt:
      'Dramatic aerial drone tracking shot sweeping over deep turquoise ocean waves crashing against dark volcanic basalt sea cliffs at twilight, cinematic mist.',
    promptAr:
      'لقطة درون جوية درامية تحلق فوق أمواج المحيط الفيروزية المتلاطمة على المنحدرات البركانية الداكنة عند الغسق.',
    modelName: 'Veo 2 Cinema',
    aspectRatio: '16:9',
    duration: 8,
    image: '/src/assets/images/showcase_ocean_drone_1797431573971.jpg',
  },
  {
    id: 'portrait-atrium',
    mode: 'image-to-video',
    title: 'Architectural Coat Motion',
    titleAr: 'تحريك بورتريه معماري',
    prompt:
      'Animate this character walking forward, smiling, moving its hands naturally, subtle wind catching the coat, cinematic camera movement.',
    promptAr:
      'حرّك هذه الشخصية وهي تمشي للأمام وتبتسم وتحرك يديها بشكل طبيعي مع حركة هواء خفيفة في المعطف وحركة كاميرا سينمائية.',
    modelName: 'Kling 1.6 Pro (Image)',
    aspectRatio: '9:16',
    duration: 5,
    image: '/src/assets/images/showcase_portrait_motion_1797431572677.jpg',
  },
  {
    id: 'mountain-coupe',
    mode: 'image-to-video',
    title: 'Alpine Coastal Tracking Shot',
    titleAr: 'تتبع سيارة على الطريق الساحلي',
    prompt:
      'Smooth low-angle rolling shot of the electric coupe accelerating along the wet coastal mountain road, realistic water spray and reflections.',
    promptAr:
      'لقطة تتبع منخفضة سلسة للسيارة الكهربائية وهي تنطلق على الطريق الساحلي الجبلي المبلل مع انعكاسات واقعية.',
    modelName: 'Luma Ray 2 (Image)',
    aspectRatio: '16:9',
    duration: 5,
    image: '/src/assets/images/showcase_mountain_car_1797431573916.jpg',
  },
];

export function HomePage({ onSelectPreset }: { onSelectPreset: (preset: ShowcasePreset) => void }) {
  const { t, lang, setLang, navigate, plans } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const faqs =
    lang === 'ar'
      ? [
          {
            q: 'كيف يعمل نظام الرصيد في Videos AI؟',
            a: 'يحصل كل حساب جديد على 20 رصيداً ترحيبياً. يختلف استهلاك الرصيد حسب النموذج المختار والمدة. يتم حجز الرصيد مؤقتاً أثناء الإنشاء ويُعاد تلقائياً إذا فشل الطلب.',
          },
          {
            q: 'ما صيغ الصور المدعومة في وضع صورة إلى فيديو؟',
            a: 'ندعم صور JPG و PNG و WEBP حتى حجم 10 ميجابايت، مع التحقق التلقائي من الموافقة وحقوق الصورة قبل البدء.',
          },
          {
            q: 'هل يمكنني استخدام الفيديوهات تجارياً؟',
            a: 'نعم، تتضمن باقات المحترف والمتقدم ترخيصاً كاملاً للاستخدام التجاري وتصدير الفيديوهات بدون علامة مائية.',
          },
          {
            q: 'ما وسائل الدفع المتاحة عند الترقية؟',
            a: 'المنصة مهيأة للربط المباشر مع بوابات الدفع المعتمدة في مصر مثل Paymob مع التحقق الآمن عبر الخادم.',
          },
        ]
      : [
          {
            q: 'How does the credit system work on Videos AI?',
            a: 'Every new account receives 20 welcome credits. Credit cost varies transparently by AI model and video duration. Credits are safely reserved during generation and automatically refunded if a job fails.',
          },
          {
            q: 'Which image formats are supported for Image-to-Video?',
            a: 'You can upload JPG, PNG, and WEBP images up to 10 MB. Our studio validates file type, file size, and creator rights confirmation before submitting.',
          },
          {
            q: 'Can I use generated videos for commercial projects?',
            a: 'Yes. Starter, Pro, and Premium tiers unlock watermark-free exports, and Pro & Premium include full commercial usage rights.',
          },
          {
            q: 'Which payment gateways are supported?',
            a: 'Videos AI includes a server-verified Paymob (Egypt) checkout and webhook verification architecture. Paid subscriptions only activate after verified payment confirmation.',
          },
        ];

  return (
    <div className="bg-[#080B14] text-white">
      {/* Hero Section */}
      <section className="relative border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-6 flex items-center justify-between gap-4">
            <p className="text-xs font-medium tracking-wide text-[#06B6D4]">
              {t('brand')} · {t('tagline')}
            </p>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#06B6D4]/50 hover:text-white transition-colors min-h-[36px]"
            >
              <Globe className="h-3.5 w-3.5 text-[#06B6D4]" />
              <span>{lang === 'en' ? 'العربية' : 'English'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.12]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                {t('heroHeadline')}
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-slate-300 leading-relaxed">
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('generator')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] min-h-[44px] whitespace-nowrap"
                >
                  <span>{t('startCreating')}</span>
                  <ArrowRight className={`h-4 w-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('explore')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-6 py-3 text-sm font-semibold text-slate-100 transition-colors hover:border-[#06B6D4]/60 hover:text-white min-h-[44px] whitespace-nowrap"
                >
                  <Play className="h-4 w-4 text-[#06B6D4]" />
                  <span>{t('exploreVideos')}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
                <div>
                  <div className="font-mono-nums text-xl font-bold text-white">2 Modes</div>
                  <div className="text-xs text-slate-400">
                    {lang === 'ar' ? 'نص وصورة إلى فيديو' : 'Text & Image to Video'}
                  </div>
                </div>
                <div>
                  <div className="font-mono-nums text-xl font-bold text-white">1080p</div>
                  <div className="text-xs text-slate-400">
                    {lang === 'ar' ? 'جودة سينمائية عالية' : 'HD Cinema Exports'}
                  </div>
                </div>
                <div>
                  <div className="font-mono-nums text-xl font-bold text-white">20</div>
                  <div className="text-xs text-slate-400">
                    {lang === 'ar' ? 'رصيد ترحيبي مجاني' : 'Welcome Credits'}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#111827] min-h-[300px] lg:h-full">
                {!imgErrors['hero'] ? (
                  <img
                    src="/src/assets/images/hero_cinematic_studio_1797431577358.jpg"
                    alt="Videos AI cinematic video production studio"
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((p) => ({ ...p, hero: true }))}
                    className="h-full w-full object-cover aspect-video lg:aspect-auto"
                  />
                ) : (
                  <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center bg-gradient-to-br from-[#111827] to-[#080B14] p-8 text-center">
                    <Film className="h-12 w-12 text-[#7C3AED] mb-3" />
                    <p className="text-sm font-medium text-slate-200">{t('brand')}</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080B14]/90 via-[#080B14]/25 to-transparent" />
                <div className="absolute bottom-4 start-4 end-4 flex items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-300">
                      {lang === 'ar' ? 'نموذج التشغيل · Kling 1.6 Pro · 16:9' : 'Featured Render · Kling 1.6 Pro · 16:9'}
                    </p>
                    <p className="text-sm font-medium text-white line-clamp-1">
                      {lang === 'ar'
                        ? 'لقطة سينمائية في مدينة ليلية ممطرة مع إضاءة أنامورفيك'
                        : 'Anamorphic nocturnal city rig overlooking rain-slicked avenues'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('generator')}
                    className="rounded-lg bg-[#06B6D4] px-3.5 py-2 text-xs font-semibold text-[#080B14] hover:bg-[#22D3EE] transition-colors shrink-0"
                  >
                    {lang === 'ar' ? 'جرّب الآن' : 'Try Studio'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Showcase Section: Text-to-Video & Image-to-Video Examples */}
      <section className="border-b border-white/10 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {lang === 'ar' ? 'أمثلة من إنشاءات المنصة' : 'Text-to-Video & Image-to-Video Showcase'}
              </h2>
              <p className="text-sm sm:text-base text-slate-400 max-w-2xl">
                {lang === 'ar'
                  ? 'اختر أي مثال لتحميل وصفه وإعداداته مباشرة داخل استوديو الفيديو.'
                  : 'Select any example to load its prompt and settings directly into the AI Video Generator.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('explore')}
              className="text-sm font-medium text-[#06B6D4] hover:text-white transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              {t('exploreVideos')} →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {SHOWCASE_PRESETS.map((item) => (
              <article
                key={item.id}
                className="group overflow-hidden rounded-xl border border-white/10 bg-[#111827] flex flex-col justify-between"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#080B14]">
                  {!imgErrors[item.id] ? (
                    <img
                      src={item.image}
                      alt={lang === 'ar' ? item.titleAr : item.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((p) => ({ ...p, [item.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#111827]">
                      <Video className="h-10 w-10 text-slate-500" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080B14]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-3 start-4 end-4 flex items-center justify-between text-xs text-slate-200">
                    <span>
                      {item.mode === 'text-to-video' ? t('textToVideo') : t('imageToVideo')} · {item.modelName} ·{' '}
                      <span className="font-mono-nums">{item.aspectRatio}</span> ·{' '}
                      <span className="font-mono-nums">{item.duration}s</span>
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-white">
                      {lang === 'ar' ? item.titleAr : item.title}
                    </h3>
                    <p className="text-sm text-slate-400 line-clamp-2 leading-relaxed">
                      {lang === 'ar' ? item.promptAr : item.prompt}
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectPreset(item)}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#080B14] px-3.5 py-2 text-xs font-medium text-white hover:border-[#7C3AED] hover:bg-[#7C3AED]/15 transition-colors min-h-[38px]"
                    >
                      <Play className="h-3.5 w-3.5 text-[#06B6D4]" />
                      <span>{lang === 'ar' ? 'فتح في الاستوديو' : 'Use Prompt in Studio'}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section className="border-b border-white/10 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {lang === 'ar' ? 'قدرات إنتاج مصممة للمبدعين والفرق' : 'Built for Serious AI Video Workflows'}
            </h2>
            <p className="text-sm sm:text-base text-slate-400 max-w-2xl">
              {lang === 'ar'
                ? 'تحكم كامل في النماذج والأبعاد والجودة وحماية الرصيد.'
                : 'Granular control over models, aspect ratios, resolution, and transparent credit accounting.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="md:col-span-2 rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#06B6D4]">
                <Film className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wide">
                  {lang === 'ar' ? 'متعدد المزودين' : 'Multi-Model Architecture'}
                </span>
              </div>
              <h3 className="text-xl font-semibold text-white">
                {lang === 'ar'
                  ? 'نماذج نص إلى فيديو وصورة إلى فيديو عبر fal.ai'
                  : 'Curated Text-to-Video & Image-to-Video Models'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'اختر بين Kling 1.6 Pro و Luma Ray 2 و Veo 2 Cinema و Wan 2.1 و Hailuo 02. يعرض الاستوديو فقط النماذج والمدد والأبعاد المتوافقة مع الوضع المختار.'
                  : 'Switch seamlessly between Kling 1.6 Pro, Luma Ray 2, Veo 2 Cinema, Wan 2.1, and Hailuo 02. The studio automatically filters compatible durations, aspect ratios, and audio options per model.'}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#7C3AED]">
                <ShieldCheck className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wide">
                  {lang === 'ar' ? 'حماية الرصيد' : 'Safe Credit Reservation'}
                </span>
              </div>
              <h3 className="text-xl font-semibold text-white">
                {lang === 'ar' ? 'استرداد تلقائي عند الفشل' : 'Automatic Refund on Failure'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'يتم حجز الرصيد بأمان قبل الإرسال، وفي حال تعذر التوليد يُعاد الرصيد فوراً إلى حسابك مع إمكانية إعادة المحاولة.'
                  : 'Credits are reserved safely at submission and automatically released back to your balance if a provider job fails.'}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#06B6D4]">
                <ImageIcon className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wide">
                  {lang === 'ar' ? 'تحريك الصور' : 'Image-to-Video'}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-white">
                {lang === 'ar' ? 'تحقق ذكي من الصور' : 'Validated Keyframe Uploads'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'دعم JPG و PNG و WEBP مع معاينة فورية وفحص الحجم وتأكيد حقوق الاستخدام.'
                  : 'Upload JPG, PNG, or WEBP frames up to 10 MB with instant preview, replacement controls, and rights verification.'}
              </p>
            </div>

            <div className="md:col-span-2 rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#7C3AED]">
                <Sliders className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wide">
                  {lang === 'ar' ? 'تحكم كامل' : 'Real-Time Tracking'}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-white">
                {lang === 'ar'
                  ? 'تتبع مباشر لحالة الفيديو ومكتبة شخصية منظمة'
                  : 'Live Job Queue, Player Preview & Personal Video Library'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'راقب حالة المعالجة لحظة بلحظة من الانتظار إلى الاكتمال، مع تشغيل مباشر وتحميل وحذف من صفحة فيديوهاتي.'
                  : 'Track every generation from queued to processing to completed, preview outputs in the built-in player, and download or manage assets anytime in My Videos.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-white/10 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">{t('howItWorks')}</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01.',
                title: lang === 'ar' ? 'اختر الوضع والوصف' : 'Choose Mode & Write Prompt',
                desc:
                  lang === 'ar'
                    ? 'ابدأ بنص إبداعي أو ارفع صورة واصف الحركة المطلوبة والأبعاد.'
                    : 'Start with a detailed text prompt or upload a source image and describe the desired camera and subject motion.',
              },
              {
                num: '02.',
                title: lang === 'ar' ? 'حدد النموذج والتكلفة' : 'Select Model & Confirm Credits',
                desc:
                  lang === 'ar'
                    ? 'شاهد التكلفة التقديرية بالرصيد قبل الإرسال، واختر المدة والجودة المتوافقة.'
                    : 'Review the transparent credit estimate before generating and pick compatible duration, resolution, and audio settings.',
              },
              {
                num: '03.',
                title: lang === 'ar' ? 'تتبع التحميل والمشاركة' : 'Render, Preview & Download',
                desc:
                  lang === 'ar'
                    ? 'يعالج الخادم الطلب بأمان ويعرض الفيديو الجاهز للمعاينة والتحميل الفوري.'
                    : 'Our server-side pipeline tracks provider progress in real time and saves your finished video to My Videos.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-2.5">
                <div className="font-mono-nums text-sm font-semibold text-[#06B6D4]">{step.num}</div>
                <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="border-b border-white/10 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">{t('pricingTitle')}</h2>
              <p className="text-sm sm:text-base text-slate-400">{t('pricingSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('pricing')}
              className="text-sm font-medium text-[#06B6D4] hover:text-white transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              {lang === 'ar' ? 'عرض كل التفاصيل' : 'Compare all plans'} →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {plans
              .filter((p) => p.planId !== 'free' && p.enabled)
              .map((plan) => (
                <div
                  key={plan.planId}
                  className={`rounded-xl border p-6 flex flex-col justify-between space-y-6 ${
                    plan.highlighted
                      ? 'border-[#7C3AED] bg-[#111827]'
                      : 'border-white/10 bg-[#111827]'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {lang === 'ar' ? plan.nameAr : plan.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {lang === 'ar' ? plan.taglineAr : plan.tagline}
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-nums text-3xl font-bold text-white">${plan.monthlyPriceUsd}</span>
                      <span className="text-xs text-slate-400">
                        / {lang === 'ar' ? 'شهر' : 'month'} ·{' '}
                        <span className="font-mono-nums text-[#06B6D4]">{plan.monthlyPriceEgp} EGP</span>
                      </span>
                    </div>
                    <div className="text-sm font-medium text-white border-y border-white/10 py-2.5 font-mono-nums">
                      {plan.monthlyCredits.toLocaleString()} {t('credits')} / {lang === 'ar' ? 'شهر' : 'mo'}
                    </div>
                    <ul className="space-y-2 text-sm text-slate-300">
                      {(lang === 'ar' ? plan.featuresAr : plan.features).map((feat, idx) => (
                        <li key={idx}>· {feat}</li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('pricing')}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors min-h-[42px] ${
                      plan.highlighted
                        ? 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                        : 'border border-white/15 bg-[#080B14] text-white hover:border-white/30'
                    }`}
                  >
                    {t('upgradePlan')}
                  </button>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">{t('faqTitle')}</h2>
          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#111827]">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-start font-medium text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && <p className="mt-3 text-sm text-slate-400 leading-relaxed">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
