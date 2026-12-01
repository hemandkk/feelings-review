import 'server-only';

import { cookies } from 'next/headers';

import { getServerEnv } from '@/config/env.server';
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, type Session } from '@/lib/auth/constants';
import { shouldUseSecureCookie } from '@/lib/auth/cookie-policy';
import { verifySessionToken } from '@/lib/auth/session-token';

export function sessionCookieOptions() {
  const env = getServerEnv();

  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    secure: shouldUseSecureCookie({
      appUrl: env.APP_URL,
      vercel: env.VERCEL === '1',
    }),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function clearedSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 0,
  };
}

export async function readRequestSession(request: Request): Promise<Session | null> {
  const cookieHeader = request.headers.get('cookie');

  if (!cookieHeader) {
    return null;
  }

  const token = readCookie(cookieHeader, SESSION_COOKIE);

  if (!token) {
    return null;
  }

  return verifySessionToken(token);
}

export async function readPageSession(): Promise<Session | null> {
  const state = await readPageSessionState();
  return state.session;
}

export async function readPageSessionState(): Promise<{
  session: Session | null;
  hasCookie: boolean;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return { session: null, hasCookie: false };
  }

  return {
    session: await verifySessionToken(token),
    hasCookie: true,
  };
}

function readCookie(cookieHeader: string, name: string): string | undefined {
  const parts = cookieHeader.split(';');

  for (const part of parts) {
    const separator = part.indexOf('=');

    if (separator === -1) {
      continue;
    }

    const key = part.slice(0, separator).trim();

    if (key !== name) {
      continue;
    }

    const value = part.slice(separator + 1).trim();
    return value ? decodeURIComponent(value) : undefined;
  }

  return undefined;
}
