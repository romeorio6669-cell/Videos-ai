import { Check, Copy, Flag, Play, Search, Video } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { fetchPublicShowcaseGenerations, submitAbuseReport } from '../lib/firebase';
import type { GenerationRecord } from '../types/app';
import { SHOWCASE_PRESETS, type ShowcasePreset } from './HomePage';

export function ExplorePage({ onSelectPreset }: { onSelectPreset: (preset: ShowcasePreset) => void }) {
  const { t, lang, firebaseUser, pushToast, navigate } = useApp();
  const [filterMode, setFilterMode] = useState<'all' | 'text-to-video' | 'image-to-video'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [communityVideos, setCommunityVideos] = useState<GenerationRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchPublicShowcaseGenerations()
      .then((list) => setCommunityVideos(list))
      .catch(() => {});
  }, []);

  const filteredPresets = useMemo(() => {
    return SHOWCASE_PRESETS.filter((item) => {
      if (filterMode !== 'all' && item.mode !== filterMode) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.prompt.toLowerCase().includes(q) ||
          item.titleAr.includes(searchTerm) ||
          item.promptAr.includes(searchTerm)
        );
      }
      return true;
    });
  }, [filterMode, searchTerm]);

  const filteredCommunity = useMemo(() => {
    return communityVideos.filter((item) => {
      if (filterMode !== 'all' && item.generationMode !== filterMode) return false;
      if (searchTerm.trim()) {
        return item.prompt.toLowerCase().includes(searchTerm.toLowerCase());
      }
      return true;
    });
  }, [communityVideos, filterMode, searchTerm]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      pushToast('error', 'Failed to copy prompt.');
    }
  };

  const handleReportSubmit = async () => {
    if (!firebaseUser) {
      navigate('login');
      return;
    }
    if (!reportTargetId || !reportReason.trim()) return;
    try {
      await submitAbuseReport({
        reporterId: firebaseUser.uid,
        generationId: reportTargetId,
        reason: reportReason,
      });
      pushToast('success', lang === 'ar' ? 'تم إرسال البلاغ للمراجعة.' : 'Report submitted for safety review.');
      setReportTargetId(null);
      setReportReason('');
    } catch {
      pushToast('error', 'Unable to submit report right now.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {lang === 'ar' ? 'استكشاف إبداعات المجتمع' : 'Explore & Community Showcase'}
          </h1>
          <p className="text-sm text-slate-400">
            {lang === 'ar'
              ? 'استلهم من أحدث أوصاف النصوص وتحريك الصور وجربها فوراً في الاستوديو.'
              : 'Browse curated Text-to-Video and Image-to-Video prompts and launch any preset in the studio.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في الأوصاف...' : 'Search prompts...'}
              className="rounded-lg border border-white/15 bg-[#111827] ps-9 pe-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#06B6D4] focus:outline-none min-h-[40px]"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#111827] p-1">
            {(['all', 'text-to-video', 'image-to-video'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilterMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterMode === m ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : m === 'text-to-video' ? t('textToVideo') : t('imageToVideo')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Curated Showcase Presets */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {filteredPresets.map((item) => {
          const text = lang === 'ar' ? item.promptAr : item.prompt;
          return (
            <article key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#111827] flex flex-col">
              <div className="relative aspect-video w-full bg-[#080B14] overflow-hidden">
                {!imgErrors[item.id] ? (
                  <img
                    src={item.image}
                    alt={lang === 'ar' ? item.titleAr : item.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((p) => ({ ...p, [item.id]: true }))}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Video className="h-10 w-10 text-slate-600" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080B14]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 start-4 text-xs text-slate-200">
                  {item.mode === 'text-to-video' ? t('textToVideo') : t('imageToVideo')} · {item.modelName} ·{' '}
                  <span className="font-mono-nums">{item.aspectRatio}</span>
                </div>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-white">{lang === 'ar' ? item.titleAr : item.title}</h2>
                  <p className="text-sm text-slate-400 leading-relaxed">{text}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPreset(item)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'استخدم هذا الوصف' : 'Try in Studio'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, text)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300 hover:text-white"
                  >
                    {copiedId === item.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{t('copyPrompt')}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Community Published Generations */}
      {filteredCommunity.length > 0 && (
        <div className="space-y-4 pt-4">
          <h2 className="font-display text-xl font-bold text-white">
            {lang === 'ar' ? 'فيديوهات المجتمع المنشورة' : 'Community Published Renders'}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCommunity.map((gen) => (
              <article key={gen.generationId} className="rounded-xl border border-white/10 bg-[#111827] overflow-hidden flex flex-col">
                {gen.outputVideoUrl && (
                  <div className="aspect-video w-full bg-black">
                    <video src={gen.outputVideoUrl} controls playsInline className="h-full w-full object-contain" />
                  </div>
                )}
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">
                      {gen.generationMode} · {gen.model} · <span className="font-mono-nums">{gen.aspectRatio}</span>
                    </p>
                    <p className="text-sm text-slate-200 line-clamp-3">{gen.prompt}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(gen.generationId, gen.prompt)}
                      className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                    >
                      {copiedId === gen.generationId ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{t('copyPrompt')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTargetId(gen.generationId)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-300"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>{t('reportContent')}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Report Dialog */}
      {reportTargetId && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#111827] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">
              {lang === 'ar' ? 'الإبلاغ عن محتوى مخالف' : 'Report Abusive Content'}
            </h2>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={lang === 'ar' ? 'اذكر سبب الإبلاغ...' : 'Describe why this video violates Acceptable Use Policy...'}
              className="w-full rounded-lg border border-white/15 bg-[#080B14] p-3 text-sm text-white"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-200"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleReportSubmit}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
              >
                {lang === 'ar' ? 'إرسال البلاغ' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
