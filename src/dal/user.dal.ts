import 'server-only';

import { findMockUserById } from '@/features/auth/server/mock-user.repository';
import type { Session } from '@/lib/auth/constants';

export function getCurrentUserProfile(session: Session) {
  const user = findMockUserById(session.id);

  if (!user) {
    return {
      id: session.id,
      email: session.email,
      name: session.name,
      role: session.role,
      source: 'session' as const,
    };
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    source: 'mock-repository' as const,
  };
}
