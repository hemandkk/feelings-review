import { APP_CONFIG } from '@/config/app.config';
import { requireRequestPermission } from '@/dal/auth.dal';
import { pullRequestReviewSchema } from '@/features/pr-review/schemas';
import { createPullRequestReview } from '@/features/pr-review/server/review.service';
import { createDeadline } from '@/lib/http/deadline';
import { AppError } from '@/lib/http/errors';
import { clientAddress, enforceRateLimit } from '@/lib/http/rate-limit';
import { readJson, toErrorResponse } from '@/lib/http/responses';
import { getLogger } from '@/lib/logger';

export const maxDuration = 10;

export async function POST(request: Request) {
  try {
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
    const deadline = createDeadline(APP_CONFIG.limits.reviewBudgetMs);
    const review = await createPullRequestReview(session, body.url, {
      signalFor: (capMs) => deadline.signal(capMs),
    });

    getLogger().info(
      {
        userId: session.id,
        provider: review.provider,
        githubMode: review.githubMode,
        filesIncluded: review.context.filesIncluded.length,
      },
      'pull request review completed',
    );

    return Response.json(review);
  } catch (error) {
    getLogger().warn(
      {
        code: error instanceof AppError ? error.code : 'internal_error',
        address: clientAddress(request),
      },
      'pull request review failed',
    );
    return toErrorResponse(error);
  }
}
