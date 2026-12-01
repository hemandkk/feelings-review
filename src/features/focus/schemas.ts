import { z } from 'zod';

import { APP_CONFIG } from '@/config/app.config';

export const focusTaskSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  priority: z.enum(['high', 'medium', 'low']),
  estimateMinutes: z.number().int().min(5).max(240),
});

export const focusRequestSchema = z.object({
  availableMinutes: z.number().int().min(15).max(480),
  tasks: z.array(focusTaskSchema).min(1).max(APP_CONFIG.limits.maxTasks),
});
