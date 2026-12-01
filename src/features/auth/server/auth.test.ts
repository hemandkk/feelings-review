import { describe, expect, it } from 'vitest';

import { clearServerEnvCache, getServerEnv } from '@/config/env.server';
import { verifyMockCredentials } from '@/features/auth/server/mock-user.repository';
import { getCurrentUserProfile } from '@/dal/user.dal';
import { signSessionToken, verifySessionToken } from '@/lib/auth/session-token';

describe('server environment', () => {
  it('accepts mock mode without Gemini credentials', () => {
    expect(getServerEnv().AI_PROVIDER).toBe('mock');
    expect(getServerEnv().GEMINI_API_KEY).toBeUndefined();
  });

  it('requires the Gemini key and model when Gemini mode is enabled', () => {
    process.env.AI_PROVIDER = 'gemini';
    clearServerEnvCache();

    expect(() => getServerEnv()).toThrow(/GEMINI_API_KEY/);

    process.env.GEMINI_API_KEY = 'test-key';
    clearServerEnvCache();

    expect(() => getServerEnv()).toThrow(/GEMINI_MODEL/);
  });
});

describe('mock authentication', () => {
  it('verifies the configured demo user and omits the password from the profile', async () => {
    const user = verifyMockCredentials('demo@example.com', 'correct-horse-battery');
    expect(user?.role).toBe('developer');
    expect(user && 'password' in user).toBe(false);
    expect(verifyMockCredentials('demo@example.com', 'wrong-password-value')).toBeNull();

    const token = await signSessionToken(user!);
    const session = await verifySessionToken(token);
    expect(session?.id).toBe(user?.id);

    const profile = getCurrentUserProfile(session!);
    expect(profile.source).toBe('mock-repository');
    expect(JSON.stringify(profile)).not.toContain('correct-horse-battery');

    const [header, payload, signature] = token.split('.');
    const replacement = payload?.endsWith('bb') ? 'aa' : 'bb';
    const tampered = `${header}.${payload?.slice(0, -2)}${replacement}.${signature}`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});
