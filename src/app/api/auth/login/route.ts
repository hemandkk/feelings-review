import { NextResponse } from 'next/server';

import { APP_CONFIG } from '@/config/app.config';
import { loginSchema } from '@/features/auth/schemas';
import { loginWithMockCredentials } from '@/features/auth/server/auth.service';
import { sessionCookieOptions } from '@/lib/auth/session';
import { AppError } from '@/lib/http/errors';
import { clientAddress, enforceRateLimit } from '@/lib/http/rate-limit';
import { assertSameOrigin } from '@/lib/http/origin';
import { readJson, toErrorResponse } from '@/lib/http/responses';
import { getLogger } from '@/lib/logger';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const limit = enforceRateLimit(
      `login:${clientAddress(request)}`,
      APP_CONFIG.rateLimit.login.limit,
      APP_CONFIG.rateLimit.login.windowMs,
    );

    if (!limit.allowed) {
      throw new AppError(
        'Too many sign-in attempts. Try again later.',
        429,
        'rate_limited',
        limit.retryAfterSeconds,
      );
    }

    const body = loginSchema.parse(await readJson(request));
    const result = await loginWithMockCredentials(body.email, body.password);
    const response = NextResponse.json(
      { user: result.user },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );

    response.cookies.set({
      ...sessionCookieOptions(),
      value: result.token,
    });

    getLogger().info({ userId: result.user.id }, 'user signed in');

    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
