import { z } from 'zod';

export const pullRequestReviewSchema = z.object({
  url: z.string().trim().min(1).max(500),
});
