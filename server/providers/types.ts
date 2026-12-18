export type GenerationMode = 'text-to-video' | 'image-to-video';
export type AspectRatio = '16:9' | '9:16' | '1:1';
export type VideoQuality = '480p' | '720p' | '1080p';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface VideoModelConfig {
  modelId: string;
  name: string;
  provider: 'fal.ai';
  endpoint: string;
  modes: GenerationMode[];
  creditCost: number;
  providerCostUsd: number;
  supportedDurations: number[];
  supportedAspectRatios: AspectRatio[];
  supportedQualities: VideoQuality[];
  supportsAudio: boolean;
  enabled: boolean;
  description: string;
  descriptionAr: string;
}

export interface PlanConfig {
  planId: 'free' | 'starter' | 'pro' | 'premium';
  name: string;
  nameAr: string;
  tagline: string;
  taglineAr: string;
  monthlyPriceUsd: number;
  monthlyPriceEgp: number;
  monthlyCredits: number;
  features: string[];
  featuresAr: string[];
  highlighted: boolean;
  enabled: boolean;
}

export interface SubmitGenerationInput {
  generationId: string;
  userId: string;
  mode: GenerationMode;
  model: VideoModelConfig;
  prompt: string;
  aspectRatio: AspectRatio;
  duration: number;
  quality: VideoQuality;
  withAudio: boolean;
  inputImageDataUrl?: string;
  inputImageUrl?: string;
}

export interface ProviderSubmitResult {
  requestId: string;
  statusUrl: string;
  responseUrl: string;
  status: 'queued' | 'processing';
}

export interface ProviderStatusResult {
  status: JobStatus;
  outputVideoUrl?: string;
  thumbnailUrl?: string;
  errorMessage?: string;
}

export interface VideoProvider {
  readonly id: string;
  isConfigured(): boolean;
  submit(input: SubmitGenerationInput): Promise<ProviderSubmitResult>;
  checkStatus(endpoint: string, requestId: string): Promise<ProviderStatusResult>;
}
