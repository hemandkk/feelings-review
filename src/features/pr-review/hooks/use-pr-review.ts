'use client';

import { useMutation } from '@tanstack/react-query';

import { APP_CONFIG } from '@/config/app.config';
import { postJson } from '@/lib/api/browser';
import type { ReviewOutput } from '@/lib/ai/types';

export type PullRequestReviewResponse = {
  provider: 'mock' | 'gemini';
  githubMode: 'live' | 'offline';
  persisted: false;
  notice: string;
  pullRequest: {
    url: string;
    title: string;
    author: string;
    baseRef: string;
    headRef: string;
    state: string;
    changedFiles: number;
    additions: number;
    deletions: number;
  };
  context: {
    filesIncluded: string[];
    filesSkipped: string[];
    sourceFiles: string[];
    truncated: boolean;
  };
  review: ReviewOutput;
};

export function usePullRequestReview() {
  return useMutation({
    mutationFn: (url: string) =>
      postJson<PullRequestReviewResponse>(
        '/api/pr-review',
        { url },
        APP_CONFIG.limits.reviewClientTimeoutMs,
      ),
  });
}
