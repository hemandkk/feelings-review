// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PullRequestReview } from '@/features/pr-review/components/pr-review';

function renderReview() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <PullRequestReview />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Pull request review presentation', () => {
  it('rejects links that are not public GitHub pull requests before calling the server', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderReview();

    const input = screen.getByLabelText('Public GitHub pull request URL');
    await user.type(input, 'https://github.com/vercel/next.js/issues/1');
    await user.click(screen.getByRole('button', { name: 'Review pull request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That is a GitHub issue, not a pull request.',
    );
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'https://gitlab.com/vercel/next.js/pull/1');
    await user.click(screen.getByRole('button', { name: 'Review pull request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not on github.com');
  });

  it('shows the recommendation, summary, and findings as separate sections', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          provider: 'gemini',
          githubMode: 'live',
          persisted: false,
          notice:
            'This review exists only in the current browser session and is not saved on the server.',
          pullRequest: {
            url: 'https://github.com/vercel/next.js/pull/1',
            title: 'Added css using aphrodite',
            author: 'impronunciable',
            baseRef: 'master',
            headRef: 'add/css',
            state: 'closed',
            changedFiles: 4,
            additions: 19,
            deletions: 7,
          },
          context: {
            filesIncluded: ['package.json'],
            filesSkipped: [],
            sourceFiles: [],
            truncated: false,
          },
          review: {
            summary: 'This pull request adds CSS support.',
            recommendation: 'approve',
            findings: [
              {
                severity: 'low',
                title: 'Unrelated dependency',
                body: 'The del package is unrelated.',
                evidence: '"del": "2.2.2"',
                filePath: 'package.json',
              },
            ],
            limitations: ['The supplied diff is complete.'],
          },
        }),
      ),
    );

    const user = userEvent.setup();
    renderReview();
    await user.type(
      screen.getByLabelText('Public GitHub pull request URL'),
      'https://github.com/vercel/next.js/pull/1',
    );
    await user.click(screen.getByRole('button', { name: 'Review pull request' }));

    const recommendation = await screen.findByRole('heading', { name: 'AI recommendation' });
    expect(recommendation.closest('section')).toHaveClass('bg-ok-bg', 'text-ok');
    expect(screen.getByText('Approve')).toBeInTheDocument();
    expect(screen.getByText(/not a GitHub review action/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Summary' })).toBeInTheDocument();
    expect(screen.getByText('This pull request adds CSS support.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Findings' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Unrelated dependency' })).toBeInTheDocument();
  });

  it('shows the server message when a pull request is private or missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            message:
              'GitHub could not find that pull request. Private repositories are not supported, and the pull request number may be wrong.',
            code: 'github_not_found',
          },
          { status: 404 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderReview();
    await user.type(
      screen.getByLabelText('Public GitHub pull request URL'),
      'https://github.com/private/repo/pull/4',
    );
    await user.click(screen.getByRole('button', { name: 'Review pull request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Private repositories are not supported',
    );
  });
});
