import { defineConfig, devices } from '@playwright/test';

const port = process.env.E2E_PORT ?? '3000';
const baseURL = `http://localhost:${port}`;

const demoEnv = {
  AUTH_MODE: 'mock',
  SESSION_SECRET: 'playwright-session-secret-32-characters',
  MOCK_USER_EMAIL: 'demo@example.com',
  MOCK_USER_PASSWORD: 'correct-horse-battery',
  AI_PROVIDER: 'mock',
  GITHUB_MODE: 'offline',
  MOOD_MOCK_LATENCY_MS: '0',
  LOG_LEVEL: 'silent',
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: process.env.CI ? `npm run start -- --port ${port}` : `npm run dev -- --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    env: {
      ...demoEnv,
      PORT: port,
      APP_URL: baseURL,
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
