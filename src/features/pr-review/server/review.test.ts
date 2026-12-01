import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearServerEnvCache } from '@/config/env.server';
import { createPullRequestReview } from '@/features/pr-review/server/review.service';
import { createGeminiProvider } from '@/lib/ai/gemini.provider';
import type { Session } from '@/lib/auth/constants';
import { AppError } from '@/lib/http/errors';

afterEach(() => {
  vi.unstubAllGlobals();
});

const developer: Session = {
  id: 'user_demo',
  email: 'demo@example.com',
  name: 'Demo Developer',
  role: 'developer',
};

describe('Gemini provider', () => {
  it('validates a JSON review and rejects an invalid payload', async () => {
    const provider = createGeminiProvider({
      apiKey: 'test-key',
      model: 'gemini-test',
      timeoutMs: 1000,
      generate: async () =>
        JSON.stringify({
          summary: 'The parser change is small.',
          recommendation: 'comment',
          findings: [
            {
              severity: 'low',
              title: 'Name the return value',
              body: 'The new return is unexplained.',
              evidence: 'return 1',
              filePath: 'src/parser.ts',
            },
          ],
          limitations: ['Only the supplied context was reviewed.'],
        }),
    });

    const review = await provider.review({
      pullRequestTitle: 'Add parser',
      pullRequestUrl: 'https://github.com/acme/widgets/pull/7',
      context: 'File: src/parser.ts',
      truncated: false,
    });

    expect(review.recommendation).toBe('comment');

    const invalid = createGeminiProvider({
      apiKey: 'test-key',
      model: 'gemini-test',
      timeoutMs: 1000,
      generate: async () => '{"summary":"missing fields"}',
    });

    await expect(
      invalid.review({
        pullRequestTitle: 'Add parser',
        pullRequestUrl: 'https://github.com/acme/widgets/pull/7',
        context: 'File: src/parser.ts',
        truncated: false,
      }),
    ).rejects.toMatchObject({ code: 'ai_invalid_output' });
  });

  it('reports a timeout instead of returning a mock review', async () => {
    const provider = createGeminiProvider({
      apiKey: 'test-key',
      model: 'gemini-test',
      timeoutMs: 1000,
      generate: async () => {
        throw Object.assign(new Error('aborted'), { name: 'TimeoutError' });
      },
    });

    await expect(
      provider.review({
        pullRequestTitle: 'Add parser',
        pullRequestUrl: 'https://github.com/acme/widgets/pull/7',
        context: 'File: src/parser.ts',
        truncated: false,
      }),
    ).rejects.toMatchObject({ code: 'ai_timeout' });
  });
});

describe('pull request review service', () => {
  it('uses live GitHub responses and does not replace a failed provider with mock output', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes('/contents/')) {
        return Response.json({
          type: 'file',
          encoding: 'base64',
          size: 40,
          content: Buffer.from('export function parse() {\n  return 1;\n}\n').toString('base64'),
        });
      }

      if (url.includes('/files')) {
        return Response.json([
          {
            filename: 'src/parser.ts',
            status: 'modified',
            additions: 1,
            deletions: 0,
            patch: '@@ -1,2 +1,3 @@\n export function parse() {\n+  return 1;\n }\n',
          },
        ]);
      }

      return Response.json({
        title: 'Add parser',
        body: '',
        state: 'open',
        html_url: 'https://github.com/acme/widgets/pull/7',
        changed_files: 1,
        additions: 1,
        deletions: 0,
        user: { login: 'octo' },
        base: { ref: 'main' },
        head: { ref: 'feat', sha: 'abc123' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const review = await createPullRequestReview(
      developer,
      'https://github.com/acme/widgets/pull/7',
    );

    expect(fetchMock).toHaveBeenCalled();
    expect(review.githubMode).toBe('live');
    expect(review.provider).toBe('mock');
    expect(review.persisted).toBe(false);
    expect(review.pullRequest.title).toBe('Add parser');
    expect(review.context.sourceFiles).toContain('src/parser.ts');
    expect(review.review.limitations.join(' ')).toContain('did not call Gemini');

    await expect(
      createPullRequestReview(developer, 'https://github.com/acme/widgets/pull/7', {
        ai: {
          name: 'gemini',
          review: async () => {
            throw new AppError('Gemini could not complete the review.', 502, 'ai_request_failed');
          },
        },
      }),
    ).rejects.toMatchObject({ code: 'ai_request_failed' });
  });

  it('labels offline GitHub fixtures when that mode is explicit', async () => {
    process.env.GITHUB_MODE = 'offline';
    clearServerEnvCache();

    const review = await createPullRequestReview(
      developer,
      'https://github.com/acme/widgets/pull/7',
    );

    expect(review.githubMode).toBe('offline');
    expect(review.pullRequest.title).toContain('Offline demonstration');
    expect(review.review.recommendation).toBe('request_changes');
  });
});
