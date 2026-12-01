import Link from 'next/link';

import { APP_CONFIG } from '@/config/app.config';

export default function HomePage() {
  return (
    <div className="bg-paper text-ink flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5">
        <p className="text-lg font-semibold">{APP_CONFIG.name}</p>
        <Link
          href="/login"
          className="bg-accent text-accent-ink rounded-full px-4 py-2 text-sm font-medium"
        >
          Sign in
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-12">
        <p className="text-accent text-sm font-medium tracking-wide">Assessment demo</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          A calmer place to check in, plan the next block, and review a pull request.
        </h1>
        <p className="text-muted mt-4 max-w-2xl text-lg leading-8">
          DevPulse is a database-free Next.js application. Mood suggestions are mocked, focus plans
          are calculated, and pull request reviews read public GitHub code before asking the
          configured AI provider. Nothing is written to a server database.
        </p>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {APP_CONFIG.navigation.slice(1).map((item) => (
            <article key={item.href} className="border-line bg-card rounded-3xl border p-4">
              <h2 className="font-semibold">{item.label}</h2>
              <p className="text-muted mt-2 text-sm leading-6">{descriptionFor(item.href)}</p>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}

function descriptionFor(href: string) {
  if (href === '/mood') {
    return 'Three contextual suggestions from a mock companion, with loading, error, and retry.';
  }

  if (href === '/focus') {
    return 'A deterministic schedule from your tasks, priorities, and available time.';
  }

  return 'A real GitHub pull request, bounded code context, and a structured review.';
}
