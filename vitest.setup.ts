import { beforeEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

vi.mock('server-only', () => ({}));

beforeEach(async () => {
  process.env.APP_URL = 'http://localhost:3000';
  process.env.AUTH_MODE = 'mock';
  process.env.SESSION_SECRET = 'test-session-secret-value-32chars-min';
  process.env.MOCK_USER_EMAIL = 'demo@example.com';
  process.env.MOCK_USER_PASSWORD = 'correct-horse-battery';
  process.env.AI_PROVIDER = 'mock';
  process.env.LOG_LEVEL = 'silent';
  process.env.MOOD_MOCK_LATENCY_MS = '0';
  process.env.GITHUB_MODE = 'live';
  process.env.GITHUB_API_BASE_URL = 'https://api.github.com';
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  delete process.env.GITHUB_TOKEN;
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL_URL;

  const env = await import('@/config/env.server');
  env.clearServerEnvCache();
  const logger = await import('@/lib/logger');
  logger.clearLogger();
  const rateLimit = await import('@/lib/http/rate-limit');
  rateLimit.clearRateLimits();
});
