import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { POST as login } from '@/app/api/auth/login/route';
import { GET as session } from '@/app/api/auth/session/route';
import { POST as mood } from '@/app/api/mood/suggestions/route';
import { POST as focus } from '@/app/api/focus/plan/route';
import { signSessionToken } from '@/lib/auth/session-token';
import type { Session } from '@/lib/auth/constants';

async function authCookie(options?: { secure?: boolean }) {
  const response = await login(
    new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'demo@example.com',
        password: 'correct-horse-battery',
      }),
    }),
  );

  expect(response.status).toBe(200);
  const setCookie = response.headers.get('set-cookie') ?? '';
  expect(setCookie).toContain('devpulse_session=');
  expect(setCookie.toLowerCase()).toContain('httponly');
  expect(setCookie.toLowerCase()).toContain('samesite=lax');
  if (options?.secure) {
    expect(setCookie.toLowerCase()).toContain('secure');
  } else {
    expect(setCookie.toLowerCase()).not.toContain('secure');
  }
  return setCookie.split(';')[0] ?? '';
}

describe('auth routes', () => {
  it('rejects a bad password and returns the session after login', async () => {
    const rejected = await login(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'demo@example.com', password: 'not-the-password' }),
      }),
    );

    expect(rejected.status).toBe(401);

    const cookie = await authCookie();
    const current = await session(
      new NextRequest('http://localhost:3000/api/auth/session', {
        headers: { cookie },
      }),
    );
    const body = (await current.json()) as { user: { email: string } };

    expect(current.status).toBe(200);
    expect(body.user.email).toBe('demo@example.com');
  });

  it('marks the cookie Secure when the deployment is Vercel', async () => {
    process.env.VERCEL = '1';
    const { clearServerEnvCache } = await import('@/config/env.server');
    clearServerEnvCache();

    const response = await login(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'demo@example.com',
          password: 'correct-horse-battery',
        }),
      }),
    );

    expect(response.headers.get('set-cookie')?.toLowerCase()).toContain('secure');
  });
});

describe('protected feature routes', () => {
  it('requires a session for mood suggestions and returns three cards', async () => {
    const anonymous = await mood(
      new NextRequest('http://localhost:3000/api/mood/suggestions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: 'I am exhausted' }),
      }),
    );
    expect(anonymous.status).toBe(401);

    const cookie = await authCookie();
    const response = await mood(
      new NextRequest('http://localhost:3000/api/mood/suggestions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ message: 'I am exhausted' }),
      }),
    );
    const body = (await response.json()) as { suggestions: unknown[]; persisted: boolean };

    expect(response.status).toBe(200);
    expect(body.suggestions).toHaveLength(3);
    expect(body.persisted).toBe(false);
  });

  it('rejects a viewer who tries to create a review and schedules focus work', async () => {
    const viewer: Session = {
      id: 'user_viewer',
      email: 'viewer@example.com',
      name: 'Viewer',
      role: 'viewer',
    };
    const token = await signSessionToken(viewer);
    const { POST } = await import('@/app/api/pr-review/route');
    const denied = await POST(
      new NextRequest('http://localhost:3000/api/pr-review', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `devpulse_session=${token}`,
        },
        body: JSON.stringify({ url: 'https://github.com/acme/widgets/pull/7' }),
      }),
    );

    expect(denied.status).toBe(403);

    const cookie = await authCookie();
    const response = await focus(
      new NextRequest('http://localhost:3000/api/focus/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          availableMinutes: 30,
          tasks: [{ id: 'one', title: 'Write notes', priority: 'low', estimateMinutes: 15 }],
        }),
      }),
    );
    const body = (await response.json()) as { plan: { blocks: Array<{ title: string }> } };

    expect(response.status).toBe(200);
    expect(body.plan.blocks[0]?.title).toBe('Write notes');
  });

  it('rejects a foreign origin and a non-JSON mutation body', async () => {
    const cookie = await authCookie();
    const foreign = await mood(
      new NextRequest('http://localhost:3000/api/mood/suggestions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie,
          origin: 'https://evil.example',
        },
        body: JSON.stringify({ message: 'I am exhausted' }),
      }),
    );

    expect(foreign.status).toBe(403);

    const text = await mood(
      new NextRequest('http://localhost:3000/api/mood/suggestions', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', cookie },
        body: 'I am exhausted',
      }),
    );

    expect(text.status).toBe(400);
  });

  it('allows the Vercel preview origin while APP_URL stays on production', async () => {
    process.env.VERCEL_ENV = 'preview';
    process.env.VERCEL_URL = 'devpulse-git-preview.vercel.app';
    process.env.APP_URL = 'https://devpulse.example';
    const { clearServerEnvCache } = await import('@/config/env.server');
    clearServerEnvCache();

    const cookie = await authCookie({ secure: true });
    const response = await mood(
      new NextRequest('http://localhost:3000/api/mood/suggestions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie,
          origin: 'https://devpulse-git-preview.vercel.app',
        },
        body: JSON.stringify({ message: 'I am exhausted' }),
      }),
    );

    expect(response.status).toBe(200);
  });
});

describe('production configuration', () => {
  it('rejects an http APP_URL on Vercel production', async () => {
    process.env.VERCEL_ENV = 'production';
    process.env.APP_URL = 'http://devpulse.example';
    const { clearServerEnvCache, getServerEnv } = await import('@/config/env.server');
    clearServerEnvCache();

    expect(() => getServerEnv()).toThrow(/APP_URL/);
  });
});
