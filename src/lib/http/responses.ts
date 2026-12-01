import { ZodError } from 'zod';

import { AppError, isAppError } from '@/lib/http/errors';
import { getLogger } from '@/lib/logger';

export function jsonError(message: string, status: number, code: string, headers?: HeadersInit) {
  return Response.json({ message, code }, { status, headers });
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    return jsonError('The request is invalid.', 400, 'invalid_request');
  }

  if (isAppError(error)) {
    const headers =
      error.retryAfterSeconds !== undefined
        ? { 'Retry-After': String(error.retryAfterSeconds) }
        : undefined;
    return jsonError(error.message, error.status, error.code, headers);
  }

  getLogger().error(
    { err: error instanceof Error ? error.name : 'unknown' },
    'unhandled request error',
  );

  return jsonError('The server could not complete this request.', 500, 'internal_error');
}

export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type') ?? '';

  if (!contentType.toLowerCase().includes('application/json')) {
    throw new AppError('Request body must be JSON.', 400, 'invalid_json');
  }

  try {
    return await request.json();
  } catch {
    throw new AppError('Request body must be JSON.', 400, 'invalid_json');
  }
}
