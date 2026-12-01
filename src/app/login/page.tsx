import { Suspense } from 'react';

import { LoginForm } from '@/features/auth/components/login-form';

export const metadata = {
  title: 'Sign in',
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <main className="bg-paper text-ink flex flex-1 items-center justify-center px-4 py-12">
      <div className="border-line bg-card w-full max-w-md rounded-3xl border p-6">
        <p className="text-accent text-sm font-medium">Shared demo account</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Sign in to DevPulse</h1>
        <p className="text-muted mt-2 text-sm leading-6">
          Credentials are checked on the server. The session is a signed cookie and is not stored in
          a database. Ask the assessment operator for the demo email and password.
        </p>
        <div className="mt-6">
          <Suspense fallback={<p className="text-muted text-sm">Loading sign in</p>}>
            <LoginGate searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const requested = typeof params.next === 'string' ? params.next : null;

  return <LoginForm nextPath={safeNext(requested)} />;
}

function safeNext(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/login')) {
    return '/dashboard';
  }

  return value;
}
