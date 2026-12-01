import { Suspense } from 'react';

import { AppShell, ShellFallback } from '@/components/app-shell';
import { requirePageSession } from '@/dal/auth.dal';

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <ProtectedFrame>{children}</ProtectedFrame>
    </Suspense>
  );
}

async function ProtectedFrame({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();

  return <AppShell user={session}>{children}</AppShell>;
}
