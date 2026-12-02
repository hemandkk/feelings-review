'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { APP_CONFIG } from '@/config/app.config';

export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="flex flex-wrap gap-1">
      {APP_CONFIG.navigation.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={
              active
                ? 'bg-accent text-accent-ink rounded-full px-3 py-1.5 text-sm font-medium'
                : 'text-ink hover:bg-paper rounded-full px-3 py-1.5 text-sm'
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
