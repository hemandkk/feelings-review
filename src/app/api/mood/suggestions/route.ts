import { APP_CONFIG } from '@/config/app.config';
import { requireRequestPermission } from '@/dal/auth.dal';
import { moodRequestSchema } from '@/features/mood/schemas';
import { createMoodSuggestions } from '@/features/mood/server/mood.service';
import { AppError } from '@/lib/http/errors';
import { clientAddress, enforceRateLimit } from '@/lib/http/rate-limit';
import { assertSameOrigin } from '@/lib/http/origin';
import { jsonNoStore, readJson, toErrorResponse } from '@/lib/http/responses';

export const maxDuration = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const session = await requireRequestPermission(request, 'mood:use');
    const limit = enforceRateLimit(
      `mood:${session.id}:${clientAddress(request)}`,
      APP_CONFIG.rateLimit.mood.limit,
      APP_CONFIG.rateLimit.mood.windowMs,
    );

    if (!limit.allowed) {
      throw new AppError(
        'Too many mood requests. Try again later.',
        429,
        'rate_limited',
        limit.retryAfterSeconds,
      );
    }

    const body = moodRequestSchema.parse(await readJson(request));
    const suggestions = await createMoodSuggestions(body.message);

    return jsonNoStore({ suggestions, persisted: false });
  } catch (error) {
    return toErrorResponse(error);
  }
}
