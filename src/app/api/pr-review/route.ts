import { APP_CONFIG } from '@/config/app.config';
import { getServerEnv } from '@/config/env.server';
import { requireRequestPermission } from '@/dal/auth.dal';
import { pullRequestReviewSchema } from '@/features/pr-review/schemas';
import { createPullRequestReview } from '@/features/pr-review/server/review.service';
import { createDeadline } from '@/lib/http/deadline';
import { AppError } from '@/lib/http/errors';
import { assertSameOrigin } from '@/lib/http/origin';
import { clientAddress, enforceRateLimit } from '@/lib/http/rate-limit';
import { jsonNoStore, readJson, toErrorResponse } from '@/lib/http/responses';
import { getLogger } from '@/lib/logger';

export const maxDuration = 60;

export async function POST(request: Request) {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  try {
    assertSameOrigin(request);
    const session = await requireRequestPermission(request, 'reviews:create');
    const limit = enforceRateLimit(
      `review:${session.id}`,
      APP_CONFIG.rateLimit.prReview.limit,
      APP_CONFIG.rateLimit.prReview.windowMs,
    );

    if (!limit.allowed) {
      throw new AppError(
        'Review limit reached for this demo session. Try again later or use mock mode when AI quota must be conserved.',
        429,
        'rate_limited',
        limit.retryAfterSeconds,
      );
    }

    const body = pullRequestReviewSchema.parse(await readJson(request));
    const deadline = createDeadline(getServerEnv().REVIEW_TIMEOUT_MS);
    const review = await createPullRequestReview(session, body.url, {
      signalFor: (capMs) => deadline.signal(capMs),
    });

    getLogger().info(
      {
        requestId,
        durationMs: Date.now() - startedAt,
        userId: session.id,
        provider: review.provider,
        githubMode: review.githubMode,
        filesIncluded: review.context.filesIncluded.length,
      },
      'pull request review completed',
    );

    return jsonNoStore(review);
  } catch (error) {
    getLogger().warn(
      {
        requestId,
        durationMs: Date.now() - startedAt,
        code: error instanceof AppError ? error.code : 'internal_error',
        address: clientAddress(request),
      },
      'pull request review failed',
    );
    return toErrorResponse(error);
  }
}
