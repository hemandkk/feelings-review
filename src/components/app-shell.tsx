import Link from 'next/link';

import { LogoutButton } from '@/components/logout-button';
import { APP_CONFIG } from '@/config/app.config';
import type { Session } from '@/lib/auth/constants';

export function AppShell({ user, children }: { user: Session; children: React.ReactNode }) {
  return (
    <div className="bg-paper text-ink min-h-full">
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <header className="border-line bg-card/90 border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link href="/dashboard" className="text-lg font-semibold tracking-tight">
              {APP_CONFIG.name}
            </Link>
            <p className="text-muted text-sm">
              {user.name} · {user.role}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Primary" className="flex flex-wrap gap-1">
              {APP_CONFIG.navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-ink hover:bg-paper rounded-full px-3 py-1.5 text-sm"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}

export function ShellFallback() {
  return (
    <div className="bg-paper min-h-full px-4 py-8">
      <div className="bg-line mx-auto h-8 w-40 animate-pulse rounded" />
    </div>
  );
}
