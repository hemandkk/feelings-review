import 'server-only';

import { z } from 'zod';

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    APP_URL: z.url().default('http://localhost:3000'),

    AUTH_MODE: z.literal('mock').default('mock'),

    SESSION_SECRET: z.string().min(32),

    MOCK_USER_EMAIL: z.email(),

    MOCK_USER_PASSWORD: z.string().min(12),

    AI_PROVIDER: z.enum(['mock', 'gemini']).default('mock'),

    GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),

    GEMINI_MODEL: z.preprocess(emptyToUndefined, z.string().min(1).optional()),

    GITHUB_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),

    GITHUB_MODE: z.enum(['live', 'offline']).default('live'),

    GITHUB_API_BASE_URL: z.url().default('https://api.github.com'),

    MOOD_MOCK_LATENCY_MS: z.preprocess((value) => {
      if (value === undefined || value === '') {
        return 600;
      }

      return value;
    }, z.coerce.number().int().min(0).max(5_000)),

    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    VERCEL: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.AI_PROVIDER === 'gemini') {
      if (!env.GEMINI_API_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['GEMINI_API_KEY'],
          message: 'Gemini API key is required',
        });
      }

      if (!env.GEMINI_MODEL) {
        ctx.addIssue({
          code: 'custom',
          path: ['GEMINI_MODEL'],
          message: 'Gemini model is required',
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | undefined;

export function clearServerEnvCache(): void {
  cachedEnv = undefined;
}

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const result = serverEnvSchema.safeParse(process.env);

  if (!result.success) {
    const invalidFields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');

    throw new Error(`Invalid server configuration: ${invalidFields}`);
  }

  cachedEnv = result.data;

  return cachedEnv;
}
