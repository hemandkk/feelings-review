import 'server-only';

import pino from 'pino';

import { getServerEnv } from '@/config/env.server';

let logger: pino.Logger | undefined;

export function getLogger(): pino.Logger {
  if (logger) {
    return logger;
  }

  logger = pino({
    level: getServerEnv().LOG_LEVEL,
    base: { service: 'devpulse' },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        'token',
        'apiKey',
        'GEMINI_API_KEY',
        'GITHUB_TOKEN',
        'SESSION_SECRET',
        'MOCK_USER_PASSWORD',
        '*.message',
        '*.context',
        '*.prompt',
        '*.source',
        '*.patch',
        '*.cookie',
      ],
      remove: true,
    },
  });

  return logger;
}

export function clearLogger(): void {
  logger = undefined;
}
