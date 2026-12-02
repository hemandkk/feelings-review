import { z } from 'zod';

export const reviewFindingSchema = z.object({
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(1_200),
  evidence: z.string().trim().min(1).max(1_200),
  filePath: z.string().trim().min(1).max(300).optional(),
});

export const reviewOutputSchema = z.object({
  summary: z.string().trim().min(1).max(1_200),
  recommendation: z.enum(['approve', 'comment', 'request_changes']),
  findings: z.array(reviewFindingSchema).max(8),
  limitations: z.array(z.string().trim().min(1).max(400)).max(8),
});

export type ReviewOutput = z.infer<typeof reviewOutputSchema>;

export type AiProviderName = 'mock' | 'gemini';

export type ReviewPromptInput = {
  pullRequestTitle: string;
  pullRequestUrl: string;
  context: string;
  truncated: boolean;
};

export type AiProvider = {
  name: AiProviderName;
  review: (input: ReviewPromptInput, signal?: AbortSignal) => Promise<ReviewOutput>;
};
