import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AIModel,
  AbuseReport,
  AspectRatio,
  GenerationMode,
  GenerationRecord,
  Lang,
  PlanId,
  PricingPlan,
  SiteSettings,
  SubscriptionRecord,
  TransactionRecord,
  UserProfile,
  VideoQuality,
} from '../types/app';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function ensureUserDocument(params: {
  uid: string;
  email: string;
  name: string;
  profileImage?: string;
  preferredLang: Lang;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();
    const newProfile: UserProfile = {
      userId: params.uid,
      name: params.name.slice(0, 100) || 'Creator',
      email: params.email.slice(0, 200),
      ...(params.profileImage ? { profileImage: params.profileImage.slice(0, 500) } : {}),
      credits: 20,
      subscriptionPlan: 'free',
      role: 'user',
      preferredLang: params.preferredLang,
      createdAt: now,
      updatedAt: now,
    };

    const txId = `tx_welcome_${params.uid}`.slice(0, 128);
    const txRef = doc(db, 'transactions', txId);
    const txData: TransactionRecord = {
      transactionId: txId,
      userId: params.uid,
      type: 'welcome',
      amount: 20,
      description: 'Welcome credits for joining Videos AI',
      status: 'completed',
      createdAt: now,
    };

    const subId = `sub_free_${params.uid}`.slice(0, 128);
    const subRef = doc(db, 'subscriptions', subId);
    const subData: SubscriptionRecord = {
      subscriptionId: subId,
      userId: params.uid,
      plan: 'free',
      status: 'active',
      provider: 'system',
      startDate: now,
      renewalDate: now,
      createdAt: now,
      updatedAt: now,
    };

    batch.set(userRef, newProfile);
    batch.set(txRef, txData);
    batch.set(subRef, subData);
    await batch.commit();

    const createdSnap = await getDoc(userRef);
    return (createdSnap.data() as UserProfile) || newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function reserveCreditsAndCreateGeneration(params: {
  uid: string;
  currentCredits: number;
  generationId: string;
  prompt: string;
  mode: GenerationMode;
  modelId: string;
  aspectRatio: AspectRatio;
  duration: number;
  quality: VideoQuality;
  withAudio: boolean;
  creditCost: number;
  inputImageUrl?: string;
}): Promise<void> {
  if (params.currentCredits < params.creditCost) {
    throw new Error('Insufficient credits for this generation.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();
  const userRef = doc(db, 'users', params.uid);
  const genRef = doc(db, 'generations', params.generationId);
  const txId = `tx_res_${params.generationId}`.slice(0, 128);
  const txRef = doc(db, 'transactions', txId);

  const genDoc: GenerationRecord = {
    generationId: params.generationId,
    userId: params.uid,
    prompt: params.prompt.trim().slice(0, 2000),
    generationMode: params.mode,
    model: params.modelId,
    aspectRatio: params.aspectRatio,
    duration: params.duration,
    quality: params.quality,
    withAudio: params.withAudio,
    ...(params.inputImageUrl ? { inputImageUrl: params.inputImageUrl.slice(0, 1500) } : {}),
    status: 'queued',
    creditsReserved: params.creditCost,
    creditsUsed: 0,
    isPublicShowcase: false,
    createdAt: now,
    updatedAt: now,
  };

  const txDoc: TransactionRecord = {
    transactionId: txId,
    userId: params.uid,
    type: 'generation_reserve',
    amount: -params.creditCost,
    description: `Reserved ${params.creditCost} credits for ${params.modelId}`,
    status: 'completed',
    relatedId: params.generationId,
    createdAt: now,
  };

  batch.update(userRef, {
    credits: params.currentCredits - params.creditCost,
    updatedAt: now,
  });
  batch.set(genRef, genDoc);
  batch.set(txRef, txDoc);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `generations/${params.generationId}`);
  }
}

export async function markGenerationProcessing(generationId: string, providerRequestId: string): Promise<void> {
  const genRef = doc(db, 'generations', generationId);
  try {
    await updateDoc(genRef, {
      status: 'processing',
      providerRequestId: providerRequestId.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `generations/${generationId}`);
  }
}

export async function markGenerationCompleted(params: {
  generationId: string;
  outputVideoUrl: string;
  creditsReserved: number;
  thumbnailUrl?: string;
}): Promise<void> {
  const genRef = doc(db, 'generations', params.generationId);
  try {
    await updateDoc(genRef, {
      status: 'completed',
      outputVideoUrl: params.outputVideoUrl.slice(0, 1500),
      ...(params.thumbnailUrl ? { thumbnailUrl: params.thumbnailUrl.slice(0, 1500) } : {}),
      creditsUsed: params.creditsReserved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `generations/${params.generationId}`);
  }
}

export async function failGenerationAndRefundCredits(params: {
  uid: string;
  generationId: string;
  creditsReserved: number;
  errorMessage: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.uid);
  const genRef = doc(db, 'generations', params.generationId);
  const txId = `tx_ref_${params.generationId}_${Date.now()}`.slice(0, 128);
  const txRef = doc(db, 'transactions', txId);

  try {
    const userSnap = await getDoc(userRef);
    const currentCredits = userSnap.exists() ? Number((userSnap.data() as UserProfile).credits || 0) : 0;

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(genRef, {
      status: 'failed',
      errorMessage: params.errorMessage.slice(0, 500),
      creditsUsed: 0,
      updatedAt: now,
    });

    batch.update(userRef, {
      credits: currentCredits + params.creditsReserved,
      lastRefundGenId: params.generationId,
      updatedAt: now,
    });

    batch.set(txRef, {
      transactionId: txId,
      userId: params.uid,
      type: 'generation_refund',
      amount: params.creditsReserved,
      description: `Refunded ${params.creditsReserved} credits for failed job`,
      status: 'refunded',
      relatedId: params.generationId,
      createdAt: now,
    } satisfies TransactionRecord);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `generations/${params.generationId}`);
  }
}

export async function fetchUserGenerations(uid: string): Promise<GenerationRecord[]> {
  try {
    const q = query(
      collection(db, 'generations'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GenerationRecord);
  } catch (error) {
    // Fallback without orderBy if composite index is still building
    try {
      const qFallback = query(collection(db, 'generations'), where('userId', '==', uid), limit(50));
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => d.data() as GenerationRecord);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'generations');
    }
  }
}

export async function fetchPublicShowcaseGenerations(): Promise<GenerationRecord[]> {
  try {
    const q = query(
      collection(db, 'generations'),
      where('isPublicShowcase', '==', true),
      where('status', '==', 'completed'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GenerationRecord);
  } catch {
    return [];
  }
}

export async function fetchUserTransactions(uid: string): Promise<TransactionRecord[]> {
  try {
    const q = query(collection(db, 'transactions'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TransactionRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transactions');
  }
}

export async function deleteUserGeneration(generationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'generations', generationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `generations/${generationId}`);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: { name?: string; profileImage?: string; preferredLang?: Lang }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitAbuseReport(params: {
  reporterId: string;
  generationId: string;
  reason: string;
}): Promise<void> {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      reporterId: params.reporterId,
      generationId: params.generationId,
      reason: params.reason.trim().slice(0, 500),
      status: 'open',
      createdAt: serverTimestamp(),
    } satisfies AbuseReport);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchFirestoreCatalog(): Promise<{
  models: AIModel[];
  plans: PricingPlan[];
  settings: SiteSettings | null;
}> {
  try {
    const [modelsSnap, plansSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'models'), limit(50))),
      getDocs(query(collection(db, 'plans'), limit(10))),
      getDoc(doc(db, 'settings', 'site')),
    ]);

    return {
      models: modelsSnap.docs.map((d) => d.data() as AIModel),
      plans: plansSnap.docs.map((d) => d.data() as PricingPlan),
      settings: settingsSnap.exists() ? (settingsSnap.data() as SiteSettings) : null,
    };
  } catch {
    return { models: [], plans: [], settings: null };
  }
}

// Admin Operations
export async function adminSeedCatalog(models: AIModel[], plans: PricingPlan[], settings: SiteSettings): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    models.forEach((m) => {
      batch.set(doc(db, 'models', m.modelId), { ...m, updatedAt: now });
    });
    plans.forEach((p) => {
      batch.set(doc(db, 'plans', p.planId), { ...p, updatedAt: now });
    });
    batch.set(doc(db, 'settings', 'site'), { ...settings, updatedAt: now });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'models');
  }
}

export async function adminFetchAllData(): Promise<{
  users: UserProfile[];
  generations: GenerationRecord[];
  transactions: TransactionRecord[];
  reports: AbuseReport[];
}> {
  try {
    const [uSnap, gSnap, tSnap, rSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'generations'), limit(100))),
      getDocs(query(collection(db, 'transactions'), limit(100))),
      getDocs(query(collection(db, 'reports'), limit(50))),
    ]);
    return {
      users: uSnap.docs.map((d) => d.data() as UserProfile),
      generations: gSnap.docs.map((d) => d.data() as GenerationRecord),
      transactions: tSnap.docs.map((d) => d.data() as TransactionRecord),
      reports: rSnap.docs.map((d) => d.data() as AbuseReport),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_overview');
  }
}

export async function adminSaveModel(model: AIModel): Promise<void> {
  try {
    await setDoc(doc(db, 'models', model.modelId), {
      ...model,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `models/${model.modelId}`);
  }
}

export async function adminSavePlan(plan: PricingPlan): Promise<void> {
  try {
    await setDoc(doc(db, 'plans', plan.planId), {
      ...plan,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `plans/${plan.planId}`);
  }
}

export async function adminSaveSettings(settings: SiteSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function adminAdjustUserCredits(params: {
  targetUserId: string;
  newCredits: number;
  newPlan: PlanId;
  deltaAmount: number;
}): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();
  const userRef = doc(db, 'users', params.targetUserId);
  const txId = `tx_adm_${params.targetUserId}_${Date.now()}`.slice(0, 128);
  const txRef = doc(db, 'transactions', txId);

  batch.update(userRef, {
    credits: Math.max(0, Math.round(params.newCredits)),
    subscriptionPlan: params.newPlan,
    updatedAt: now,
  });

  batch.set(txRef, {
    transactionId: txId,
    userId: params.targetUserId,
    type: 'admin_adjustment',
    amount: Math.round(params.deltaAmount),
    description: `Admin adjustment (Plan: ${params.newPlan})`,
    status: 'completed',
    createdAt: now,
  } satisfies TransactionRecord);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.targetUserId}`);
  }
}
