import 'server-only';

import { getServerEnv } from '@/config/env.server';
import type { PublicUser } from '@/lib/auth/constants';
import { secretsMatch } from '@/lib/auth/secrets';

const DEMO_USER_ID = 'user_demo';

export function verifyMockCredentials(email: string, password: string): PublicUser | null {
  const env = getServerEnv();
  const emailMatches = email.trim().toLowerCase() === env.MOCK_USER_EMAIL.toLowerCase();
  const passwordMatches = secretsMatch(password, env.MOCK_USER_PASSWORD);

  if (!emailMatches || !passwordMatches) {
    return null;
  }

  return demoUser(env.MOCK_USER_EMAIL);
}

export function findMockUserById(id: string): PublicUser | null {
  if (id !== DEMO_USER_ID) {
    return null;
  }

  return demoUser(getServerEnv().MOCK_USER_EMAIL);
}

function demoUser(email: string): PublicUser {
  return {
    id: DEMO_USER_ID,
    email,
    name: 'Demo Developer',
    role: 'developer',
  };
}
