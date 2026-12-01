import 'server-only';

import { redirect } from 'next/navigation';

import type { Permission, Session } from '@/lib/auth/constants';
import { hasPermission } from '@/lib/auth/permissions';
import { readPageSessionState, readRequestSession } from '@/lib/auth/session';
import { AppError } from '@/lib/http/errors';

export async function requireRequestSession(request: Request): Promise<Session> {
  const session = await readRequestSession(request);

  if (!session) {
    throw new AppError('Sign in to continue.', 401, 'unauthenticated');
  }

  return session;
}

export async function requireRequestPermission(
  request: Request,
  permission: Permission,
): Promise<Session> {
  const session = await requireRequestSession(request);

  if (!hasPermission(session.role, permission)) {
    throw new AppError('You do not have access to this operation.', 403, 'forbidden');
  }

  return session;
}

export async function requirePageSession(): Promise<Session> {
  const { session, hasCookie } = await readPageSessionState();

  if (!session) {
    redirect(hasCookie ? '/api/auth/logout' : '/login');
  }

  return session;
}

export async function requirePagePermission(permission: Permission): Promise<Session> {
  const session = await requirePageSession();

  if (!hasPermission(session.role, permission)) {
    redirect('/dashboard?notice=forbidden');
  }

  return session;
}
