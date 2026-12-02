import 'server-only';

import { AppError } from '@/lib/http/errors';
import { isTimeoutError } from '@/lib/http/deadline';

export type GitHubPullRequestFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
};

export type GitHubPullRequest = {
  title: string;
  body: string;
  author: string;
  baseRef: string;
  headRef: string;
  headSha: string;
  state: string;
  changedFiles: number;
  additions: number;
  deletions: number;
  htmlUrl: string;
  files: GitHubPullRequestFile[];
};

type GitHubClientOptions = {
  baseUrl: string;
  token?: string;
  fetcher?: typeof fetch;
};

export function createGitHubClient(options: GitHubClientOptions) {
  const fetcher = options.fetcher ?? fetch;

  return {
    async getPullRequest(
      owner: string,
      repo: string,
      number: number,
      signal: AbortSignal,
    ): Promise<GitHubPullRequest> {
      const pull = await requestJson<RawPull>(
        fetcher,
        options,
        `/repos/${owner}/${repo}/pulls/${number}`,
        signal,
      );
      const files = await requestJson<RawFile[]>(
        fetcher,
        options,
        `/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`,
        signal,
      );

      if (!Array.isArray(files)) {
        throw new AppError('GitHub returned an unexpected file list.', 502, 'github_error');
      }

      return {
        title: pull.title ?? 'Untitled pull request',
        body: pull.body ?? '',
        author: pull.user?.login ?? 'unknown',
        baseRef: pull.base?.ref ?? 'unknown',
        headRef: pull.head?.ref ?? 'unknown',
        headSha: pull.head?.sha ?? '',
        state: pull.state ?? 'unknown',
        changedFiles: pull.changed_files ?? files.length,
        additions: pull.additions ?? 0,
        deletions: pull.deletions ?? 0,
        htmlUrl: pull.html_url ?? `https://github.com/${owner}/${repo}/pull/${number}`,
        files: files.map((file) => ({
          filename: file.filename,
          status: file.status ?? 'modified',
          additions: file.additions ?? 0,
          deletions: file.deletions ?? 0,
          patch: file.patch,
        })),
      };
    },

    async getFileSource(
      owner: string,
      repo: string,
      path: string,
      ref: string,
      signal: AbortSignal,
    ): Promise<string | null> {
      const encodedPath = path
        .split('/')
        .map((segment) => encodeURIComponent(segment))
        .join('/');
      const payload = await requestJson<RawContent>(
        fetcher,
        options,
        `/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
        signal,
      );

      if (Array.isArray(payload) || payload.type !== 'file' || !payload.content) {
        return null;
      }

      if (payload.encoding && payload.encoding !== 'base64') {
        return null;
      }

      if ((payload.size ?? 0) > 200_000) {
        return null;
      }

      const decoded = Buffer.from(payload.content.replace(/\n/g, ''), 'base64').toString('utf8');

      if (decoded.includes('\u0000')) {
        return null;
      }

      return decoded;
    },
  };
}

async function requestJson<T>(
  fetcher: typeof fetch,
  options: GitHubClientOptions,
  path: string,
  signal: AbortSignal,
): Promise<T> {
  let response: Response;

  try {
    response = await fetcher(`${options.baseUrl}${path}`, {
      headers: githubHeaders(options.token),
      signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new AppError('GitHub did not respond before the timeout.', 504, 'github_timeout');
    }

    throw new AppError('The GitHub request failed.', 502, 'github_unavailable');
  }

  if (response.status === 404) {
    throw new AppError(
      'GitHub could not find that pull request. Private repositories are not supported, and the pull request number may be wrong.',
      404,
      'github_not_found',
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new AppError(
      'GitHub refused the request. Check the token scope or the API rate limit.',
      502,
      'github_forbidden',
    );
  }

  if (response.status === 429) {
    throw new AppError('GitHub rate limit reached. Try again later.', 429, 'github_rate_limited');
  }

  if (!response.ok) {
    throw new AppError('GitHub returned an unexpected response.', 502, 'github_error');
  }

  return (await response.json()) as T;
}

function githubHeaders(token?: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'devpulse',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

type RawPull = {
  title?: string;
  body?: string | null;
  state?: string;
  html_url?: string;
  changed_files?: number;
  additions?: number;
  deletions?: number;
  user?: { login?: string };
  base?: { ref?: string };
  head?: { ref?: string; sha?: string };
};

type RawFile = {
  filename: string;
  status?: string;
  additions?: number;
  deletions?: number;
  patch?: string;
};

type RawContent = {
  type?: string;
  encoding?: string;
  content?: string;
  size?: number;
};
