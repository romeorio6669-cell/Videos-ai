export type Lang = 'en' | 'ar';

export type PageRoute =
  | 'home'
  | 'generator'
  | 'explore'
  | 'pricing'
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'my-videos'
  | 'profile'
  | 'billing'
  | 'admin'
  | 'terms'
  | 'privacy'
  | 'acceptable-use';

export type GenerationMode = 'text-to-video' | 'image-to-video';
export type AspectRatio = '16:9' | '9:16' | '1:1';
export type VideoQuality = '480p' | '720p' | '1080p';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type PlanId = 'free' | 'starter' | 'pro' | 'premium';

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  profileImage?: string;
  credits: number;
  subscriptionPlan: PlanId;
  role: 'user' | 'admin';
  preferredLang?: Lang;
  lastRefundGenId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GenerationRecord {
  generationId: string;
  userId: string;
  prompt: string;
  generationMode: GenerationMode;
  model: string;
  aspectRatio: AspectRatio;
  duration: number;
  quality: VideoQuality;
  withAudio: boolean;
  inputImageUrl?: string;
  outputVideoUrl?: string;
  thumbnailUrl?: string;
  providerRequestId?: string;
  status: JobStatus;
  errorMessage?: string;
  creditsReserved: number;
  creditsUsed: number;
  isPublicShowcase: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  transactionId: string;
  userId: string;
  type: 'welcome' | 'generation_reserve' | 'generation_charge' | 'generation_refund' | 'subscription' | 'admin_adjustment';
  amount: number;
  description: string;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  relatedId?: string;
  createdAt?: unknown;
}

export interface SubscriptionRecord {
  subscriptionId: string;
  userId: string;
  plan: PlanId;
  status: 'active' | 'cancelled' | 'expired' | 'pending_payment';
  provider: string;
  startDate?: unknown;
  renewalDate?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AIModel {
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
  updatedAt?: unknown;
}

export interface PricingPlan {
  planId: PlanId;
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
  updatedAt?: unknown;
}

export interface SiteSettings {
  settingId: string;
  siteName: string;
  allowSignups: boolean;
  maintenanceMode: boolean;
  requirePermissionCheckbox: boolean;
  defaultFreeCredits: number;
  updatedAt?: unknown;
}

export interface AbuseReport {
  reportId: string;
  reporterId: string;
  generationId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt?: unknown;
}

export interface IntegrationsStatus {
  falConfigured: boolean;
  paymob: {
    configured: boolean;
    missingVars: string[];
  };
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
