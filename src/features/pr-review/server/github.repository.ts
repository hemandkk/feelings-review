import 'server-only';

import { getServerEnv } from '@/config/env.server';
import { createGitHubClient, type GitHubPullRequest } from '@/lib/github/client';
import type { ParsedPullRequest } from '@/lib/github/url';
import { AppError } from '@/lib/http/errors';

export type PullRequestSnapshot = GitHubPullRequest & {
  mode: 'live' | 'offline';
  owner: string;
  repo: string;
  number: number;
  sources: Record<string, string | null>;
};

export async function loadPullRequest(
  parsed: ParsedPullRequest,
  signalFor: (capMs: number) => AbortSignal,
): Promise<PullRequestSnapshot> {
  const env = getServerEnv();

  if (env.GITHUB_MODE === 'offline') {
    return offlineSnapshot(parsed);
  }

  const client = createGitHubClient({
    baseUrl: env.GITHUB_API_BASE_URL,
    token: env.GITHUB_TOKEN,
  });

  try {
    const pullRequest = await client.getPullRequest(
      parsed.owner,
      parsed.repo,
      parsed.number,
      signalFor(8_000),
    );

    return {
      ...pullRequest,
      mode: 'live',
      owner: parsed.owner,
      repo: parsed.repo,
      number: parsed.number,
      sources: {},
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError('The GitHub request failed.', 502, 'github_unavailable');
  }
}

export async function loadFileSource(
  snapshot: PullRequestSnapshot,
  path: string,
  signal: AbortSignal,
): Promise<string | null> {
  if (snapshot.mode === 'offline') {
    return snapshot.sources[path] ?? null;
  }

  if (!snapshot.headSha) {
    return null;
  }

  const env = getServerEnv();
  const client = createGitHubClient({
    baseUrl: env.GITHUB_API_BASE_URL,
    token: env.GITHUB_TOKEN,
  });

  try {
    return await client.getFileSource(
      snapshot.owner,
      snapshot.repo,
      path,
      snapshot.headSha,
      signal,
    );
  } catch (error) {
    if (error instanceof AppError && error.code === 'deadline_exceeded') {
      throw error;
    }

    return null;
  }
}

function offlineSnapshot(parsed: ParsedPullRequest): PullRequestSnapshot {
  const filename = 'src/demo/session.ts';
  const source = 'export function run(userInput: string) {\n  eval(userInput)\n}\n';

  return {
    mode: 'offline',
    owner: parsed.owner,
    repo: parsed.repo,
    number: parsed.number,
    title: `Offline demonstration for ${parsed.owner}/${parsed.repo}#${parsed.number}`,
    body: 'This pull request body is a labelled fixture. It is not data from GitHub.',
    author: 'offline-demo',
    baseRef: 'main',
    headRef: 'demo',
    headSha: 'offline',
    state: 'open',
    changedFiles: 1,
    additions: 1,
    deletions: 0,
    htmlUrl: parsed.url,
    files: [
      {
        filename,
        status: 'modified',
        additions: 1,
        deletions: 0,
        patch:
          '@@ -1,2 +1,3 @@\n export function run(userInput: string) {\n+  eval(userInput)\n }\n',
      },
    ],
    sources: {
      [filename]: source,
    },
  };
}
