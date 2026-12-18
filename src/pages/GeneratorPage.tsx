import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  failGenerationAndRefundCredits,
  fetchUserGenerations,
  markGenerationCompleted,
  markGenerationProcessing,
  reserveCreditsAndCreateGeneration,
  storage,
} from '../lib/firebase';
import { getDownloadURL, ref as storageRef, uploadString } from 'firebase/storage';
import type { AspectRatio, GenerationMode, GenerationRecord, VideoQuality } from '../types/app';
import type { ShowcasePreset } from './HomePage';

const TEXT_EXAMPLES = [
  {
    label: 'Apple Character in City',
    labelAr: 'تفاحة تمشي في المدينة',
    prompt:
      'A realistic cinematic video of a cute red apple character walking through a colorful city, talking and smiling, professional lighting, smooth camera movement.',
  },
  {
    label: 'Ocean Cliffs Drone',
    labelAr: 'تصوير جوي للمنحدرات',
    prompt:
      'Dramatic aerial drone shot sweeping over turquoise ocean waves crashing against dark volcanic cliffs at twilight, atmospheric mist, 8k cinema grade.',
  },
  {
    label: 'Rainy Nocturnal Street',
    labelAr: 'شارع ليلي ممطر',
    prompt:
      'Slow anamorphic dolly shot down a rain-slicked city avenue at night, soft reflections on wet asphalt, subtle fog, moody architectural lighting.',
  },
];

const MOTION_EXAMPLES = [
  {
    label: 'Character Walking & Smiling',
    labelAr: 'شخصية تمشي وتبتسم',
    prompt:
      'Animate this character walking forward, smiling, moving its hands naturally, cinematic camera movement.',
  },
  {
    label: 'Subtle Portrait Wind & Orbit',
    labelAr: 'حركة بورتريه خفيفة',
    prompt:
      'Gentle slow camera push-in, subtle natural breeze moving hair and fabric, soft sunlight shimmer, lifelike breathing motion.',
  },
  {
    label: 'Vehicle Rolling Tracking Shot',
    labelAr: 'تتبع حركة السيارة',
    prompt:
      'Smooth low-angle rolling tracking shot following the vehicle forward along the wet road, spinning wheels, realistic light reflections.',
  },
];

export function GeneratorPage({
  initialPreset,
  onClearPreset,
}: {
  initialPreset: ShowcasePreset | null;
  onClearPreset: () => void;
}) {
  const {
    t,
    lang,
    navigate,
    firebaseUser,
    userProfile,
    models,
    siteSettings,
    integrations,
    pushToast,
  } = useApp();

  const [mode, setMode] = useState<GenerationMode>('text-to-video');
  const [prompt, setPrompt] = useState('');
  const [selectedModelId, setSelectedModelId] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [duration, setDuration] = useState<number>(5);
  const [quality, setQuality] = useState<VideoQuality>('720p');
  const [withAudio, setWithAudio] = useState(false);

  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [imageError, setImageError] = useState<string>('');
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [activeJob, setActiveJob] = useState<GenerationRecord | null>(null);
  const [recentJobs, setRecentJobs] = useState<GenerationRecord[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Filter models strictly supporting the chosen mode & enabled
  const compatibleModels = useMemo(() => {
    return models.filter((m) => m.enabled && m.modes.includes(mode));
  }, [models, mode]);

  // Keep selectedModelId valid when mode changes
  useEffect(() => {
    if (compatibleModels.length === 0) {
      setSelectedModelId('');
      return;
    }
    const stillValid = compatibleModels.some((m) => m.modelId === selectedModelId);
    if (!stillValid) {
      setSelectedModelId(compatibleModels[0].modelId);
    }
  }, [compatibleModels, selectedModelId]);

  const currentModel = useMemo(
    () => compatibleModels.find((m) => m.modelId === selectedModelId) || compatibleModels[0] || null,
    [compatibleModels, selectedModelId]
  );

  // Sync supported duration, aspectRatio, quality, audio when model changes
  useEffect(() => {
    if (!currentModel) return;
    if (!currentModel.supportedDurations.includes(duration)) {
      setDuration(currentModel.supportedDurations[0] ?? 5);
    }
    if (!currentModel.supportedAspectRatios.includes(aspectRatio)) {
      setAspectRatio(currentModel.supportedAspectRatios[0] ?? '16:9');
    }
    if (!currentModel.supportedQualities.includes(quality)) {
      setQuality(currentModel.supportedQualities[0] ?? '720p');
    }
    if (!currentModel.supportsAudio) {
      setWithAudio(false);
    }
  }, [currentModel, duration, aspectRatio, quality]);

  // Load preset from landing/explore
  useEffect(() => {
    if (!initialPreset) return;
    setMode(initialPreset.mode);
    setPrompt(lang === 'ar' ? initialPreset.promptAr : initialPreset.prompt);
    setAspectRatio(initialPreset.aspectRatio);
    if (initialPreset.mode === 'image-to-video') {
      setImageDataUrl(initialPreset.image);
      setImageName(`${initialPreset.id}.jpg`);
      setPermissionConfirmed(true);
    }
    onClearPreset();
  }, [initialPreset, lang, onClearPreset]);

  // Load user's recent jobs
  useEffect(() => {
    if (!firebaseUser) {
      setRecentJobs([]);
      return;
    }
    fetchUserGenerations(firebaseUser.uid)
      .then((list) => setRecentJobs(list.slice(0, 6)))
      .catch(() => {});
  }, [firebaseUser]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  const handleImageFile = (file: File | undefined) => {
    setImageError('');
    if (!file) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setImageError(
        lang === 'ar'
          ? 'صيغة غير مدعومة. يرجى رفع صورة JPG أو PNG أو WEBP.'
          : 'Unsupported file type. Please upload a JPG, PNG, or WEBP image.'
      );
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setImageError(
        lang === 'ar'
          ? 'حجم الصورة يتجاوز الحد الأقصى المسموح به (10 ميجابايت).'
          : 'Image size exceeds the 10 MB maximum limit.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyPrompt = async () => {
    if (!prompt.trim()) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('error', 'Unable to copy prompt to clipboard.');
    }
  };

  const handleClearAll = () => {
    setPrompt('');
    setImageDataUrl('');
    setImageName('');
    setImageError('');
    setPermissionConfirmed(false);
    setWithAudio(false);
  };

  const pollJobStatus = (params: {
    uid: string;
    generationId: string;
    modelId: string;
    requestId: string;
    creditsReserved: number;
  }) => {
    const runPoll = async () => {
      if (!firebaseUser) return;
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/generations/status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            modelId: params.modelId,
            requestId: params.requestId,
          }),
        });

        const data = (await res.json()) as {
          status?: 'queued' | 'processing' | 'completed' | 'failed';
          outputVideoUrl?: string;
          errorMessage?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || 'Failed to poll video status.');
        }

        if (data.status === 'completed' && data.outputVideoUrl) {
          await markGenerationCompleted({
            generationId: params.generationId,
            outputVideoUrl: data.outputVideoUrl,
            creditsReserved: params.creditsReserved,
          });
          setActiveJob((prev) =>
            prev && prev.generationId === params.generationId
              ? { ...prev, status: 'completed', outputVideoUrl: data.outputVideoUrl, creditsUsed: params.creditsReserved }
              : prev
          );
          pushToast('success', lang === 'ar' ? 'تم إنشاء الفيديو بنجاح!' : 'Your AI video is ready!');
          fetchUserGenerations(params.uid).then((list) => setRecentJobs(list.slice(0, 6))).catch(() => {});
          return;
        }

        if (data.status === 'failed') {
          const errMsg = data.errorMessage || 'Provider failed to render video.';
          await failGenerationAndRefundCredits({
            uid: params.uid,
            generationId: params.generationId,
            creditsReserved: params.creditsReserved,
            errorMessage: errMsg,
          });
          setActiveJob((prev) =>
            prev && prev.generationId === params.generationId
              ? { ...prev, status: 'failed', errorMessage: errMsg }
              : prev
          );
          pushToast('error', `${errMsg} (${params.creditsReserved} credits refunded)`);
          return;
        }

        setActiveJob((prev) =>
          prev && prev.generationId === params.generationId
            ? { ...prev, status: data.status || 'processing' }
            : prev
        );
        pollTimerRef.current = window.setTimeout(runPoll, 3500);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Status check failed.';
        await failGenerationAndRefundCredits({
          uid: params.uid,
          generationId: params.generationId,
          creditsReserved: params.creditsReserved,
          errorMessage: msg,
        });
        setActiveJob((prev) =>
          prev && prev.generationId === params.generationId
            ? { ...prev, status: 'failed', errorMessage: msg }
            : prev
        );
        pushToast('error', msg);
      }
    };

    pollTimerRef.current = window.setTimeout(runPoll, 2500);
  };

  const handleGenerate = async (overridePrompt?: string) => {
    if (submitting) return;

    if (!firebaseUser || !userProfile) {
      pushToast('info', lang === 'ar' ? 'يرجى تسجيل الدخول أولاً لإنشاء الفيديو.' : 'Please sign in first to generate videos.');
      navigate('login');
      return;
    }

    if (siteSettings.maintenanceMode) {
      pushToast('error', lang === 'ar' ? 'المنصة في وضع الصيانة حالياً.' : 'Platform is currently in maintenance mode.');
      return;
    }

    const activePrompt = (overridePrompt ?? prompt).trim();
    if (activePrompt.length < 3) {
      pushToast('error', lang === 'ar' ? 'يرجى كتابة وصف واضح للفيديو.' : 'Please enter a descriptive prompt (at least 3 characters).');
      return;
    }

    if (!currentModel) {
      pushToast('error', lang === 'ar' ? 'لا يوجد نموذج متاح لهذا الوضع.' : 'No enabled model is available for this mode.');
      return;
    }

    if (mode === 'image-to-video') {
      if (!imageDataUrl) {
        pushToast('error', lang === 'ar' ? 'يرجى رفع صورة أولاً.' : 'Please upload an image for Image-to-Video mode.');
        return;
      }
      if (siteSettings.requirePermissionCheckbox && !permissionConfirmed) {
        pushToast(
          'error',
          lang === 'ar'
            ? 'يرجى تأكيد امتلاك الإذن لتحريك هذه الصورة.'
            : 'Please confirm you have permission to upload and animate this image.'
        );
        return;
      }
    }

    if (userProfile.credits < currentModel.creditCost) {
      pushToast(
        'error',
        lang === 'ar'
          ? `رصيدك الحالي (${userProfile.credits}) غير كافٍ. المطلوب ${currentModel.creditCost}.`
          : `Insufficient credits (${userProfile.credits} available, ${currentModel.creditCost} required).`
      );
      return;
    }

    setSubmitting(true);
    const generationId = `gen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      // Optional Firebase Storage upload when image is a local base64 upload; fallback to secure server transfer if storage bucket is unavailable
      let uploadedImageUrl: string | undefined;
      if (mode === 'image-to-video' && imageDataUrl.startsWith('data:')) {
        try {
          const imgRef = storageRef(storage, `uploads/${firebaseUser.uid}/${generationId}.jpg`);
          await uploadString(imgRef, imageDataUrl, 'data_url');
          uploadedImageUrl = await getDownloadURL(imgRef);
        } catch {
          // If Firebase Storage rules/CORS aren't configured yet, send validated data URL directly to our server
          uploadedImageUrl = undefined;
        }
      } else if (mode === 'image-to-video' && imageDataUrl.startsWith('/src/')) {
        // Local showcase asset converted to data URL for provider payload
        const resp = await fetch(imageDataUrl);
        const blob = await resp.blob();
        const converted = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.readAsDataURL(blob);
        });
        if (converted) {
          setImageDataUrl(converted);
        }
      }

      // Reserve credits atomically in Firestore
      await reserveCreditsAndCreateGeneration({
        uid: firebaseUser.uid,
        currentCredits: userProfile.credits,
        generationId,
        prompt: activePrompt,
        mode,
        modelId: currentModel.modelId,
        aspectRatio,
        duration,
        quality,
        withAudio,
        creditCost: currentModel.creditCost,
        inputImageUrl: uploadedImageUrl,
      });

      const initialRecord: GenerationRecord = {
        generationId,
        userId: firebaseUser.uid,
        prompt: activePrompt,
        generationMode: mode,
        model: currentModel.modelId,
        aspectRatio,
        duration,
        quality,
        withAudio,
        inputImageUrl: uploadedImageUrl,
        status: 'queued',
        creditsReserved: currentModel.creditCost,
        creditsUsed: 0,
        isPublicShowcase: false,
      };
      setActiveJob(initialRecord);

      // Submit to secure backend route
      const idToken = await firebaseUser.getIdToken();
      const submitRes = await fetch('/api/generations/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          generationId,
          mode,
          modelId: currentModel.modelId,
          modelConfig: currentModel,
          prompt: activePrompt,
          aspectRatio,
          duration,
          quality,
          withAudio,
          inputImageUrl: uploadedImageUrl,
          inputImageDataUrl: uploadedImageUrl ? undefined : imageDataUrl.startsWith('data:') ? imageDataUrl : undefined,
          permissionConfirmed,
        }),
      });

      const submitData = (await submitRes.json()) as {
        ok?: boolean;
        requestId?: string;
        error?: string;
        setupInstructions?: string;
      };

      if (!submitRes.ok || !submitData.requestId) {
        const reason = submitData.setupInstructions || submitData.error || 'Generation request failed.';
        await failGenerationAndRefundCredits({
          uid: firebaseUser.uid,
          generationId,
          creditsReserved: currentModel.creditCost,
          errorMessage: reason,
        });
        setActiveJob({ ...initialRecord, status: 'failed', errorMessage: reason });
        pushToast('error', `${reason} — Reserved credits were released.`);
        return;
      }

      await markGenerationProcessing(generationId, submitData.requestId);
      setActiveJob({ ...initialRecord, status: 'processing', providerRequestId: submitData.requestId });

      pollJobStatus({
        uid: firebaseUser.uid,
        generationId,
        modelId: currentModel.modelId,
        requestId: submitData.requestId,
        creditsReserved: currentModel.creditCost,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start generation.';
      pushToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {lang === 'ar' ? 'استوديو إنشاء الفيديو بالذكاء الاصطناعي' : 'AI Video Generator Studio'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {lang === 'ar'
              ? 'أنشئ فيديوهات سينمائية من النصوص أو حرّك صورك بدقة عالية.'
              : 'Generate cinematic videos from text prompts or animate uploaded images.'}
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {userProfile ? (
            <div className="rounded-lg border border-white/10 bg-[#111827] px-4 py-2 text-sm">
              <span className="text-slate-400">{t('availableCredits')}: </span>
              <span className="font-mono-nums font-bold text-[#06B6D4]">{userProfile.credits}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('login')}
              className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white hover:bg-[#6D28D9] min-h-[40px]"
            >
              {t('signIn')}
            </button>
          )}
        </div>
      </div>

      {/* Honest Server API Key Notice when FAL_KEY is missing */}
      {!integrations.falConfigured && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-100 space-y-1">
            <div className="font-semibold">
              {lang === 'ar'
                ? 'مفتاح fal.ai غير مضاف بعد (FAL_KEY)'
                : 'fal.ai Provider Credentials Not Configured (FAL_KEY)'}
            </div>
            <p className="text-amber-200/80 leading-relaxed">
              {lang === 'ar'
                ? 'لإرسال طلبات توليد الفيديو الفعلية إلى fal.ai، أضف متغير البيئة FAL_KEY في إعدادات الأسرار على الخادم. لا تقوم المنصة بمحاكاة نتائج وهمية.'
                : 'Add the server-side FAL_KEY environment variable in AI Studio Secrets (from fal.ai/dashboard/keys) to execute live video generation. Videos AI never fakes generated video outputs.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111827] p-5 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#080B14] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setMode('text-to-video')}
              className={`flex items-center justify-center gap-2 rounded-md py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] ${
                mode === 'text-to-video'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Film className="h-4 w-4" />
              <span>{t('textToVideo')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('image-to-video')}
              className={`flex items-center justify-center gap-2 rounded-md py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] ${
                mode === 'image-to-video'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              <span>{t('imageToVideo')}</span>
            </button>
          </div>

          {/* Image Upload Zone (Image-to-Video only) */}
          {mode === 'image-to-video' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-white">{t('uploadImageTitle')}</label>
                <span className="text-xs text-slate-400">{t('uploadImageHint')}</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleImageFile(e.target.files?.[0])}
              />

              {!imageDataUrl ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-xl border border-dashed border-white/20 bg-[#080B14] p-6 text-center hover:border-[#06B6D4] transition-colors flex flex-col items-center justify-center gap-2"
                >
                  <Upload className="h-6 w-6 text-[#06B6D4]" />
                  <span className="text-sm font-medium text-white">
                    {lang === 'ar' ? 'اختر صورة من جهازك' : 'Choose an image from your device'}
                  </span>
                  <span className="text-xs text-slate-400">JPG, PNG, WEBP · Max 10 MB</span>
                </button>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#080B14] p-3 space-y-3">
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                    <img
                      src={imageDataUrl}
                      alt="Uploaded source frame"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-300">{imageName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md border border-white/15 px-2.5 py-1.5 text-slate-200 hover:text-white"
                      >
                        {t('replaceImage')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageDataUrl('');
                          setImageName('');
                          setPermissionConfirmed(false);
                        }}
                        className="rounded-md border border-red-500/30 px-2.5 py-1.5 text-red-300 hover:bg-red-500/10"
                      >
                        {t('removeImage')}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {imageError && <p className="text-xs text-red-400">{imageError}</p>}

              {siteSettings.requirePermissionCheckbox && (
                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissionConfirmed}
                    onChange={(e) => setPermissionConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#080B14] accent-[#7C3AED]"
                  />
                  <span className="leading-relaxed">{t('permissionConfirm')}</span>
                </label>
              )}
            </div>
          )}

          {/* Prompt Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="video-prompt" className="text-sm font-medium text-white">
                {mode === 'text-to-video' ? t('promptLabel') : t('motionPromptLabel')}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  disabled={!prompt.trim()}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white disabled:opacity-40"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{t('copyPrompt')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('clearAll')}</span>
                </button>
              </div>
            </div>

            <textarea
              id="video-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={2000}
              placeholder={mode === 'text-to-video' ? t('promptPlaceholderT2V') : t('promptPlaceholderI2V')}
              className="w-full rounded-lg border border-white/15 bg-[#080B14] p-3 text-sm text-white placeholder:text-slate-500 focus:border-[#06B6D4] focus:outline-none resize-y"
            />
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t('promptExamples')}:</span>
              <span className="font-mono-nums">{prompt.length} / 2000</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(mode === 'text-to-video' ? TEXT_EXAMPLES : MOTION_EXAMPLES).map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPrompt(ex.prompt)}
                  className="rounded-md border border-white/10 bg-[#080B14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-[#7C3AED] hover:text-white transition-colors"
                >
                  {lang === 'ar' ? ex.labelAr : ex.label}
                </button>
              ))}
            </div>
          </div>

          {/* Model Selection */}
          <div className="space-y-2">
            <label htmlFor="model-select" className="text-sm font-medium text-white">
              {t('modelLabel')}
            </label>
            <select
              id="model-select"
              value={currentModel?.modelId || ''}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080B14] px-3 py-2.5 text-sm text-white focus:border-[#06B6D4] focus:outline-none min-h-[42px]"
            >
              {compatibleModels.map((m) => (
                <option key={m.modelId} value={m.modelId}>
                  {m.name} ({m.creditCost} {t('credits')})
                </option>
              ))}
            </select>
            {currentModel && (
              <p className="text-xs text-slate-400 leading-relaxed">
                {lang === 'ar' ? currentModel.descriptionAr : currentModel.description}
              </p>
            )}
          </div>

          {/* Aspect Ratio, Duration, Quality */}
          {currentModel && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">{t('aspectRatioLabel')}</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-2 text-sm text-white min-h-[40px]"
                >
                  {currentModel.supportedAspectRatios.map((ar) => (
                    <option key={ar} value={ar}>
                      {ar === '16:9' ? '16:9 Landscape' : ar === '9:16' ? '9:16 Vertical' : '1:1 Square'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">{t('durationLabel')}</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-2 text-sm text-white font-mono-nums min-h-[40px]"
                >
                  {currentModel.supportedDurations.map((d) => (
                    <option key={d} value={d}>
                      {d}s
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">{t('qualityLabel')}</label>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as VideoQuality)}
                  className="w-full rounded-lg border border-white/15 bg-[#080B14] px-2.5 py-2 text-sm text-white font-mono-nums min-h-[40px]"
                >
                  {currentModel.supportedQualities.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Audio Support Toggle */}
          {currentModel?.supportsAudio && (
            <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#080B14] px-3.5 py-2.5 cursor-pointer">
              <span className="flex items-center gap-2 text-sm text-slate-200">
                <Volume2 className="h-4 w-4 text-[#06B6D4]" />
                <span>{t('audioLabel')}</span>
              </span>
              <input
                type="checkbox"
                checked={withAudio}
                onChange={(e) => setWithAudio(e.target.checked)}
                className="h-4 w-4 accent-[#7C3AED]"
              />
            </label>
          )}

          {/* Cost Summary + Submit */}
          <div className="border-t border-white/10 pt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">{t('estimatedCost')}</span>
              <span className="font-mono-nums font-bold text-white">
                {currentModel ? `${currentModel.creditCost} ${t('credits')}` : '—'}
              </span>
            </div>

            <button
              type="button"
              disabled={submitting || !currentModel}
              onClick={() => handleGenerate()}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-50 min-h-[46px]"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
              <span>{submitting ? t('generating') : t('generateVideo')}</span>
            </button>
          </div>
        </div>

        {/* Preview & Live Job Queue Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-lg font-semibold text-white">
                {lang === 'ar' ? 'معاينة الفيديو وحالة المعالجة' : 'Video Output & Job Progress'}
              </h2>
              {activeJob && (
                <span className="text-xs font-medium text-slate-300 font-mono-nums">
                  {activeJob.status === 'queued' && t('statusQueued')}
                  {activeJob.status === 'processing' && t('statusProcessing')}
                  {activeJob.status === 'completed' && t('statusCompleted')}
                  {activeJob.status === 'failed' && t('statusFailed')}
                </span>
              )}
            </div>

            {!activeJob && (
              <div className="aspect-video w-full rounded-xl border border-dashed border-white/15 bg-[#080B14] flex flex-col items-center justify-center p-8 text-center space-y-3">
                <Film className="h-10 w-10 text-slate-500" />
                <div className="space-y-1 max-w-md">
                  <p className="text-sm font-medium text-white">
                    {lang === 'ar' ? 'منطقة معاينة الفيديو جاهزة' : 'Your video preview will render here'}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {lang === 'ar'
                      ? 'اكتب وصفاً أو ارفع صورة واختر النموذج ثم اضغط على إنشاء الفيديو.'
                      : 'Write a prompt or upload an image, choose your compatible model, and click Generate Video.'}
                  </p>
                </div>
              </div>
            )}

            {activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing') && (
              <div className="aspect-video w-full rounded-xl border border-white/10 bg-[#080B14] flex flex-col items-center justify-center p-8 text-center space-y-4">
                <Loader2 className="h-10 w-10 text-[#06B6D4] animate-spin" />
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-white">
                    {activeJob.status === 'queued'
                      ? lang === 'ar'
                        ? 'في انتظار دور المعالجة...'
                        : 'Queued with AI Provider...'
                      : lang === 'ar'
                      ? 'جارٍ إنشاء الفيديو عبر fal.ai...'
                      : 'Rendering Video Frames via fal.ai...'}
                  </p>
                  <p className="text-xs text-slate-400 max-w-md line-clamp-2">{activeJob.prompt}</p>
                </div>
              </div>
            )}

            {activeJob && activeJob.status === 'completed' && activeJob.outputVideoUrl && (
              <div className="space-y-4">
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-black border border-white/10">
                  <video
                    src={activeJob.outputVideoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    {activeJob.model} · <span className="font-mono-nums">{activeJob.aspectRatio}</span> ·{' '}
                    <span className="font-mono-nums">{activeJob.duration}s</span> ·{' '}
                    <span className="font-mono-nums">{activeJob.creditsUsed} {t('credits')}</span>
                  </div>
                  <a
                    href={activeJob.outputVideoUrl}
                    download={`videos-ai-${activeJob.generationId}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#080B14] hover:bg-[#22D3EE]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t('downloadVideo')}</span>
                  </a>
                </div>
              </div>
            )}

            {activeJob && activeJob.status === 'failed' && (
              <div className="rounded-xl border border-red-500/35 bg-red-950/20 p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <X className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-red-200">
                      {lang === 'ar' ? 'تعذر إكمال إنشاء الفيديو' : 'Video Generation Failed'}
                    </h3>
                    <p className="text-xs text-red-200/80 leading-relaxed">{activeJob.errorMessage}</p>
                    <p className="text-xs text-emerald-300 pt-1">
                      {lang === 'ar'
                        ? `تمت إعادة ${activeJob.creditsReserved} رصيداً إلى حسابك.`
                        : `${activeJob.creditsReserved} reserved credits were safely returned to your balance.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleGenerate(activeJob.prompt)}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:border-[#06B6D4]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t('retryJob')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Recent Studio History */}
          {recentJobs.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">{t('recentGenerations')}</h3>
                <button
                  type="button"
                  onClick={() => navigate('my-videos')}
                  className="text-xs font-medium text-[#06B6D4] hover:text-white"
                >
                  {t('navMyVideos')} →
                </button>
              </div>

              <div className="divide-y divide-white/10">
                {recentJobs.map((job) => (
                  <div key={job.generationId} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm text-white truncate">{job.prompt}</p>
                      <p className="text-xs text-slate-400">
                        {job.generationMode} · {job.model} · <span className="font-mono-nums">{job.status}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveJob(job)}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white shrink-0"
                    >
                      {lang === 'ar' ? 'عرض' : 'View'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
