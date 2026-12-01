import 'server-only';

import { verifyMockCredentials } from '@/features/auth/server/mock-user.repository';
import type { PublicUser } from '@/lib/auth/constants';
import { signSessionToken } from '@/lib/auth/session-token';
import { AppError } from '@/lib/http/errors';

export async function loginWithMockCredentials(email: string, password: string) {
  const user = verifyMockCredentials(email, password);

  if (!user) {
    throw new AppError('The email or password is incorrect.', 401, 'invalid_credentials');
  }

  const token = await signSessionToken(user);

  return { user: toPublicUser(user), token };
}

function toPublicUser(user: PublicUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}
