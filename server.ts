import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { DEFAULT_MODELS, DEFAULT_PLANS, DEFAULT_SITE_SETTINGS, findDefaultModel } from './server/providers/catalog.ts';
import { falProvider } from './server/providers/falProvider.ts';
import { createPaymobCheckoutSession, getPaymobConfigStatus, verifyPaymobHmac } from './server/payments/paymob.ts';
import type { AspectRatio, GenerationMode, VideoModelConfig, VideoQuality } from './server/providers/types.ts';

interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

// Initialize Firebase Admin SDK with projectId only for token verification (verifyIdToken requires no IAM).
function initFirebaseTokenVerifier() {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  let projectId = '';
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        projectId = parsed.projectId;
      }
    } catch {
      // Ignore malformed config during boot
    }
  }
  if (!projectId) {
    return null;
  }
  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

const adminAuth = initFirebaseTokenVerifier();

function getAdminEmailAllowlist(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || 'romeorio6669@gmail.com';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!adminAuth) {
    res.status(503).json({
      error: 'Firebase authentication verifier is not initialized on the server.',
      code: 'AUTH_NOT_CONFIGURED',
    });
    return;
  }

  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Bearer authentication token.', code: 'UNAUTHORIZED' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.', code: 'UNAUTHORIZED' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.', code: 'INVALID_TOKEN' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
    return;
  }
  const allowlist = getAdminEmailAllowlist();
  if (!user.emailVerified || !allowlist.has(user.email)) {
    res.status(403).json({ error: 'Administrator privileges verified on server are required.', code: 'FORBIDDEN' });
    return;
  }
  next();
}

const BANNED_PROMPT_PATTERNS = [
  /\b(csam|child\s+sexual|underage\s+nude|explicit\s+minor)\b/i,
  /\b(terrorist\s+bomb|build\s+explosive|make\s+ricin)\b/i,
  /\b(non[- ]?consensual\s+deepfake|revenge\s+porn)\b/i,
];

function validatePromptSafety(prompt: string): string | null {
  if (typeof prompt !== 'string') return 'Prompt must be a text string.';
  const trimmed = prompt.trim();
  if (trimmed.length < 3 || trimmed.length > 2000) {
    return 'Prompt must be between 3 and 2000 characters.';
  }
  for (const rx of BANNED_PROMPT_PATTERNS) {
    if (rx.test(trimmed)) {
      return 'Prompt violates Videos AI Acceptable Use Policy and cannot be processed.';
    }
  }
  return null;
}

function validateImageInput(dataUrl?: string, url?: string): string | null {
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        return 'Image URL must use HTTPS.';
      }
      return null;
    } catch {
      return 'Invalid image URL.';
    }
  }
  if (dataUrl) {
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return 'Only JPG, PNG, and WEBP images are supported.';
    }
    const approxBytes = Math.ceil((match[2].length * 3) / 4);
    if (approxBytes > 10 * 1024 * 1024) {
      return 'Uploaded image exceeds the 10 MB size limit.';
    }
    return null;
  }
  return 'An uploaded image is required for Image-to-Video mode.';
}

// Track active generation IDs in-memory to block duplicate submissions
const inFlightGenerationIds = new Map<string, number>();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  // Public catalog + non-secret runtime status
  app.get('/api/catalog', (_req, res) => {
    res.json({
      models: DEFAULT_MODELS,
      plans: DEFAULT_PLANS,
      settings: DEFAULT_SITE_SETTINGS,
      integrations: {
        falConfigured: falProvider.isConfigured(),
        paymob: getPaymobConfigStatus(),
      },
    });
  });

  // Server-verified provider & payment configuration diagnostics (admin only)
  app.get('/api/admin/system-status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    res.json({
      verifiedAdminEmail: req.authUser?.email,
      providers: {
        falAi: {
          configured: falProvider.isConfigured(),
          envVar: 'FAL_KEY',
        },
      },
      payments: {
        paymob: getPaymobConfigStatus(),
      },
    });
  });

  // Submit video generation job to fal.ai (server-side key only)
  app.post('/api/generations/submit', requireAuth, async (req: AuthedRequest, res) => {
    const uid = req.authUser!.uid;
    const body = (req.body || {}) as {
      generationId?: string;
      mode?: GenerationMode;
      modelId?: string;
      modelConfig?: VideoModelConfig;
      prompt?: string;
      aspectRatio?: AspectRatio;
      duration?: number;
      quality?: VideoQuality;
      withAudio?: boolean;
      inputImageDataUrl?: string;
      inputImageUrl?: string;
      permissionConfirmed?: boolean;
    };

    const generationId = typeof body.generationId === 'string' ? body.generationId.trim() : '';
    if (!/^[a-zA-Z0-9_\-]{6,128}$/.test(generationId)) {
      res.status(400).json({ error: 'Invalid generationId.', code: 'INVALID_INPUT' });
      return;
    }

    const dedupeKey = `${uid}:${generationId}`;
    if (inFlightGenerationIds.has(dedupeKey)) {
      res.status(409).json({ error: 'Duplicate generation submission blocked.', code: 'DUPLICATE_REQUEST' });
      return;
    }

    const mode = body.mode;
    if (mode !== 'text-to-video' && mode !== 'image-to-video') {
      res.status(400).json({ error: 'Invalid generation mode.', code: 'INVALID_MODE' });
      return;
    }

    const promptError = validatePromptSafety(body.prompt || '');
    if (promptError) {
      res.status(400).json({ error: promptError, code: 'INVALID_PROMPT' });
      return;
    }

    if (mode === 'image-to-video') {
      if (!body.permissionConfirmed) {
        res.status(400).json({
          error: 'You must confirm you have permission to upload and animate this image.',
          code: 'PERMISSION_REQUIRED',
        });
        return;
      }
      const imgErr = validateImageInput(body.inputImageDataUrl, body.inputImageUrl);
      if (imgErr) {
        res.status(400).json({ error: imgErr, code: 'INVALID_IMAGE' });
        return;
      }
    }

    // Resolve authoritative model configuration
    const catalogModel = findDefaultModel(String(body.modelId || ''));
    const model: VideoModelConfig | undefined = catalogModel
      ? {
          ...catalogModel,
          // Keep endpoint strictly from server allowlist even if admin tweaked display/cost in Firestore
          creditCost: typeof body.modelConfig?.creditCost === 'number' ? body.modelConfig.creditCost : catalogModel.creditCost,
          enabled: typeof body.modelConfig?.enabled === 'boolean' ? body.modelConfig.enabled : catalogModel.enabled,
        }
      : undefined;

    if (!model) {
      res.status(400).json({ error: 'Selected AI model was not found.', code: 'MODEL_NOT_FOUND' });
      return;
    }
    if (!model.enabled) {
      res.status(400).json({ error: 'Selected AI model is currently disabled.', code: 'MODEL_DISABLED' });
      return;
    }
    if (!model.modes.includes(mode)) {
      res.status(400).json({
        error: `${model.name} does not support ${mode} mode.`,
        code: 'MODE_NOT_SUPPORTED',
      });
      return;
    }

    const aspectRatio = body.aspectRatio || '16:9';
    if (!model.supportedAspectRatios.includes(aspectRatio)) {
      res.status(400).json({ error: `Aspect ratio ${aspectRatio} is not supported by ${model.name}.` });
      return;
    }

    const duration = Number(body.duration || model.supportedDurations[0]);
    if (!model.supportedDurations.includes(duration)) {
      res.status(400).json({ error: `Duration ${duration}s is not supported by ${model.name}.` });
      return;
    }

    const quality = body.quality || model.supportedQualities[0];
    if (!model.supportedQualities.includes(quality)) {
      res.status(400).json({ error: `Quality ${quality} is not supported by ${model.name}.` });
      return;
    }

    if (!falProvider.isConfigured()) {
      res.status(503).json({
        code: 'PROVIDER_NOT_CONFIGURED',
        error: 'FAL_KEY is not configured on the server.',
        setupInstructions:
          'Set the FAL_KEY environment variable in AI Studio Secrets (from https://fal.ai/dashboard/keys) and restart the server to run real AI video generation.',
      });
      return;
    }

    inFlightGenerationIds.set(dedupeKey, Date.now());
    try {
      const result = await falProvider.submit({
        generationId,
        userId: uid,
        mode,
        model,
        prompt: body.prompt!.trim(),
        aspectRatio,
        duration,
        quality,
        withAudio: Boolean(body.withAudio && model.supportsAudio),
        inputImageDataUrl: body.inputImageDataUrl,
        inputImageUrl: body.inputImageUrl,
      });

      res.json({
        ok: true,
        provider: 'fal.ai',
        endpoint: model.endpoint,
        requestId: result.requestId,
        status: result.status,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit video generation.';
      res.status(502).json({ error: message, code: 'PROVIDER_SUBMIT_FAILED' });
    } finally {
      // Allow retry after 10 seconds if needed
      setTimeout(() => inFlightGenerationIds.delete(dedupeKey), 10000);
    }
  });

  // Poll fal.ai job status securely on server
  app.post('/api/generations/status', requireAuth, async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as { modelId?: string; requestId?: string };
    const model = findDefaultModel(String(body.modelId || ''));
    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';

    if (!model) {
      res.status(400).json({ error: 'Unknown modelId.', code: 'MODEL_NOT_FOUND' });
      return;
    }
    if (!requestId) {
      res.status(400).json({ error: 'Missing provider requestId.', code: 'INVALID_INPUT' });
      return;
    }

    try {
      const statusResult = await falProvider.checkStatus(model.endpoint, requestId);
      res.json(statusResult);
    } catch (err) {
      const code = (err as { code?: string }).code;
      const message = err instanceof Error ? err.message : 'Failed to check provider status.';
      res.status(code === 'PROVIDER_NOT_CONFIGURED' ? 503 : 502).json({ error: message, code: code || 'STATUS_ERROR' });
    }
  });

  // Paymob Checkout Initialization
  app.post('/api/payments/create-checkout', requireAuth, async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as { planId?: string; userName?: string };
    const plan = DEFAULT_PLANS.find((p) => p.planId === body.planId && p.planId !== 'free');
    if (!plan) {
      res.status(400).json({ error: 'Invalid paid subscription plan selected.', code: 'INVALID_PLAN' });
      return;
    }

    const paymobStatus = getPaymobConfigStatus();
    if (!paymobStatus.configured) {
      res.status(503).json({
        configured: false,
        code: 'PAYMENT_NOT_CONFIGURED',
        missingVars: paymobStatus.missingVars,
        error: `Payment gateway is not configured. Required environment variables: ${paymobStatus.missingVars.join(', ')}`,
      });
      return;
    }

    try {
      const orderReference = `vai_${req.authUser!.uid}_${plan.planId}_${Date.now()}`;
      const session = await createPaymobCheckoutSession({
        userId: req.authUser!.uid,
        userEmail: req.authUser!.email || 'user@videos-ai.app',
        userName: body.userName || req.authUser!.email || 'Videos AI Creator',
        planId: plan.planId,
        amountEgp: plan.monthlyPriceEgp,
        orderReference,
      });

      res.json({
        configured: true,
        provider: 'paymob',
        orderReference,
        ...session,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to start Paymob checkout.';
      res.status(502).json({ error: message, code: 'PAYMENT_GATEWAY_ERROR' });
    }
  });

  // Paymob Webhook Callback with HMAC verification
  app.post('/api/payments/webhook/paymob', (req, res) => {
    const hmacQuery = typeof req.query.hmac === 'string' ? req.query.hmac : '';
    const payload = (req.body || {}) as { obj?: Record<string, unknown> };
    if (!payload.obj || !verifyPaymobHmac(payload.obj, hmacQuery)) {
      res.status(403).json({ error: 'Invalid Paymob HMAC signature.' });
      return;
    }

    // Verified Paymob webhook event (transaction state: success / refunded / voided)
    const success = Boolean(payload.obj.success);
    const isRefunded = Boolean(payload.obj.is_refunded);
    res.json({
      received: true,
      verified: true,
      success,
      isRefunded,
    });
  });

  // Vite / Static serving
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Videos AI server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Videos AI server:', err);
  process.exit(1);
});
