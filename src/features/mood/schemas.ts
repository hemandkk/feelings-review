import { z } from 'zod';

import { APP_CONFIG } from '@/config/app.config';

export const moodRequestSchema = z.object({
  message: z.string().trim().min(1).max(APP_CONFIG.limits.moodMessageLength),
});
