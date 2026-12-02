import 'server-only';

import { getServerEnv, type ServerEnv } from '@/config/env.server';
import { AppError } from '@/lib/http/errors';

export function allowedOrigin(
  env: Pick<ServerEnv, 'APP_URL' | 'VERCEL_ENV' | 'VERCEL_URL'>,
): string {
  if (env.VERCEL_ENV === 'preview' && env.VERCEL_URL) {
    return `https://${env.VERCEL_URL}`;
  }

  return new URL(env.APP_URL).origin;
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');

  if (!origin) {
    return;
  }

  const expected = allowedOrigin(getServerEnv());

  if (origin !== expected) {
    throw new AppError('This action is not allowed from that site.', 403, 'invalid_origin');
  }
}
