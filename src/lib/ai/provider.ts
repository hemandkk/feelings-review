import 'server-only';

import { APP_CONFIG } from '@/config/app.config';
import { getServerEnv } from '@/config/env.server';
import { createMockAiProvider } from '@/lib/ai/mock.provider';
import type { AiProvider } from '@/lib/ai/types';
import { AppError } from '@/lib/http/errors';

export async function getAiProvider(): Promise<AiProvider> {
  const env = getServerEnv();

  if (env.AI_PROVIDER === 'mock') {
    return createMockAiProvider();
  }

  if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL) {
    throw new AppError(
      'Gemini mode is enabled but the provider is not configured.',
      500,
      'ai_not_configured',
    );
  }

  const { createGeminiProvider } = await import('@/lib/ai/gemini.provider');

  return createGeminiProvider({
    apiKey: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL,
    timeoutMs: APP_CONFIG.limits.aiRequestTimeoutMs,
  });
}
