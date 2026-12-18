import type {
  ProviderStatusResult,
  ProviderSubmitResult,
  SubmitGenerationInput,
  VideoProvider,
} from './types.ts';

const FAL_QUEUE_BASE = 'https://queue.fal.run';

const ALLOWED_FAL_ENDPOINTS = new Set([
  'fal-ai/kling-video/v1.6/pro/text-to-video',
  'fal-ai/kling-video/v1.6/pro/image-to-video',
  'fal-ai/luma-dream-machine/ray-2',
  'fal-ai/luma-dream-machine/ray-2/image-to-video',
  'fal-ai/veo2',
  'fal-ai/wan-i2v',
  'fal-ai/minimax/hailuo-02/standard/text-to-video',
]);

function getFalKey(): string {
  return (process.env.FAL_KEY || '').trim();
}

function validateEndpoint(endpoint: string): string {
  const cleaned = endpoint.replace(/^\/+/, '');
  if (!ALLOWED_FAL_ENDPOINTS.has(cleaned) && !/^fal-ai\/[a-zA-Z0-9_.\-/]+$/.test(cleaned)) {
    throw new Error('Unsupported provider model endpoint.');
  }
  return cleaned;
}

export class FalVideoProvider implements VideoProvider {
  public readonly id = 'fal.ai';

  public isConfigured(): boolean {
    return getFalKey().length > 0;
  }

  public async submit(input: SubmitGenerationInput): Promise<ProviderSubmitResult> {
    const apiKey = getFalKey();
    if (!apiKey) {
      const err = new Error(
        'FAL_KEY is not configured on the server. Add FAL_KEY in Secrets / environment variables to run real video generation.'
      ) as Error & { code?: string };
      err.code = 'PROVIDER_NOT_CONFIGURED';
      throw err;
    }

    const endpoint = validateEndpoint(input.model.endpoint);
    const submitUrl = `${FAL_QUEUE_BASE}/${endpoint}`;

    const body: Record<string, unknown> = {
      prompt: input.prompt,
      aspect_ratio: input.aspectRatio,
      duration: `${input.duration}s`,
    };

    if (input.model.endpoint.includes('veo2')) {
      body.duration = `${input.duration}s`;
    } else if (input.model.endpoint.includes('kling')) {
      body.duration = String(input.duration);
    } else if (input.model.endpoint.includes('wan-i2v')) {
      delete body.duration;
      body.resolution = input.quality === '480p' ? '480p' : '720p';
    }

    if (input.model.supportsAudio) {
      body.generate_audio = Boolean(input.withAudio);
    }

    if (input.mode === 'image-to-video') {
      const imageSource = input.inputImageUrl || input.inputImageDataUrl;
      if (!imageSource) {
        throw new Error('An input image is required for image-to-video generation.');
      }
      body.image_url = imageSource;
    }

    const response = await fetch(submitUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`fal.ai submission failed (${response.status}): ${text.slice(0, 300)}`);
    }

    const data = (await response.json()) as {
      request_id?: string;
      status_url?: string;
      response_url?: string;
    };

    if (!data.request_id) {
      throw new Error('fal.ai did not return a valid request_id.');
    }

    return {
      requestId: data.request_id,
      statusUrl: `${FAL_QUEUE_BASE}/${endpoint}/requests/${encodeURIComponent(data.request_id)}/status`,
      responseUrl: `${FAL_QUEUE_BASE}/${endpoint}/requests/${encodeURIComponent(data.request_id)}`,
      status: 'queued',
    };
  }

  public async checkStatus(endpoint: string, requestId: string): Promise<ProviderStatusResult> {
    const apiKey = getFalKey();
    if (!apiKey) {
      const err = new Error('FAL_KEY is not configured on the server.') as Error & { code?: string };
      err.code = 'PROVIDER_NOT_CONFIGURED';
      throw err;
    }

    const safeEndpoint = validateEndpoint(endpoint);
    if (!/^[a-zA-Z0-9_\-]+$/.test(requestId)) {
      throw new Error('Invalid provider request ID.');
    }

    const statusUrl = `${FAL_QUEUE_BASE}/${safeEndpoint}/requests/${encodeURIComponent(requestId)}/status`;
    const statusRes = await fetch(statusUrl, {
      headers: {
        Authorization: `Key ${apiKey}`,
      },
    });

    if (!statusRes.ok) {
      const errText = await statusRes.text();
      return {
        status: 'failed',
        errorMessage: `Provider status error (${statusRes.status}): ${errText.slice(0, 220)}`,
      };
    }

    const statusJson = (await statusRes.json()) as {
      status?: string;
      error?: string;
    };

    const rawStatus = (statusJson.status || '').toUpperCase();
    if (rawStatus === 'IN_QUEUE') {
      return { status: 'queued' };
    }
    if (rawStatus === 'IN_PROGRESS') {
      return { status: 'processing' };
    }
    if (rawStatus === 'FAILED' || rawStatus === 'CANCELLED') {
      return {
        status: 'failed',
        errorMessage: statusJson.error || 'The AI video generation job failed at the provider.',
      };
    }
    if (rawStatus === 'COMPLETED') {
      const resultUrl = `${FAL_QUEUE_BASE}/${safeEndpoint}/requests/${encodeURIComponent(requestId)}`;
      const resultRes = await fetch(resultUrl, {
        headers: {
          Authorization: `Key ${apiKey}`,
        },
      });

      if (!resultRes.ok) {
        const errText = await resultRes.text();
        return {
          status: 'failed',
          errorMessage: `Unable to fetch completed video output (${resultRes.status}): ${errText.slice(0, 200)}`,
        };
      }

      const resultJson = (await resultRes.json()) as {
        video?: { url?: string };
        data?: { video?: { url?: string } };
      };

      const videoUrl = resultJson.video?.url || resultJson.data?.video?.url;
      if (!videoUrl) {
        return {
          status: 'failed',
          errorMessage: 'Provider completed without returning a video URL.',
        };
      }

      return {
        status: 'completed',
        outputVideoUrl: videoUrl,
      };
    }

    return { status: 'processing' };
  }
}

export const falProvider = new FalVideoProvider();
