import 'server-only';

import { getServerEnv } from '@/config/env.server';
import { MOOD_ERROR_TOKEN, type MoodSuggestion } from '@/features/mood/types';
import { buildMoodSuggestions } from '@/features/mood/server/mood.provider';
import { AppError } from '@/lib/http/errors';

export async function createMoodSuggestions(message: string): Promise<MoodSuggestion[]> {
  const latency = getServerEnv().MOOD_MOCK_LATENCY_MS;

  if (latency > 0) {
    await delay(latency);
  }

  if (message.includes(MOOD_ERROR_TOKEN)) {
    throw new AppError(
      'The mood companion could not prepare suggestions. Try again.',
      503,
      'mood_unavailable',
    );
  }

  const suggestions = buildMoodSuggestions(message);

  if (suggestions.length !== 3) {
    throw new AppError('The mood companion returned an unexpected response.', 500, 'mood_invalid');
  }

  return suggestions;
}

function delay(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
