// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrimaryNav } from '@/components/primary-nav';

const pathname = vi.hoisted(() => ({ current: '/dashboard' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

describe('PrimaryNav', () => {
  beforeEach(() => {
    pathname.current = '/dashboard';
  });

  afterEach(() => {
    cleanup();
  });

  it('highlights the item for the current route', () => {
    pathname.current = '/focus';
    render(<PrimaryNav />);

    expect(screen.getByRole('link', { name: 'Focus Planner' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('highlights a nested route under the same section', () => {
    pathname.current = '/pr-review/history';
    render(<PrimaryNav />);

    expect(screen.getByRole('link', { name: 'PR Review' })).toHaveAttribute('aria-current', 'page');
  });
});
