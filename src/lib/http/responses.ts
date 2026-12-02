import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';

import { AppError, isAppError } from '@/lib/http/errors';
import { getLogger } from '@/lib/logger';

const BODY_LIMIT_BYTES = 64_000;

export function jsonError(message: string, status: number, code: string, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'private, no-store');
  return Response.json({ message, code }, { status, headers: responseHeaders });
}

export function jsonNoStore(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export function toErrorResponse(error: unknown): Response {
  unstable_rethrow(error);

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

  const declaredLength = Number(request.headers.get('content-length') ?? '0');

  if (Number.isFinite(declaredLength) && declaredLength > BODY_LIMIT_BYTES) {
    throw new AppError('The request body is too large.', 413, 'payload_too_large');
  }

  try {
    const text = await request.text();

    if (text.length > BODY_LIMIT_BYTES) {
      throw new AppError('The request body is too large.', 413, 'payload_too_large');
    }

    return JSON.parse(text) as unknown;
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }

    throw new AppError('Request body must be JSON.', 400, 'invalid_json');
  }
}
