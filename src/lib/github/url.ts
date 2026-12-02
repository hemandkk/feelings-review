export type ParsedPullRequest = {
  owner: string;
  repo: string;
  number: number;
  url: string;
};

const PULL_REQUEST_URL =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)\/?(?:\?.*)?(?:#.*)?$/;

export function describePullRequestUrl(value: string): string | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return 'Enter a public GitHub pull request URL.';
  }

  if (parsePullRequestUrl(trimmed)) {
    return null;
  }

  let url: URL;

  try {
    url = new URL(trimmed);
  } catch {
    return 'That is not a valid URL. Use https://github.com/owner/repo/pull/123.';
  }

  if (url.protocol !== 'https:') {
    return 'Use https://. Pull request links must start with https://github.com.';
  }

  const host = url.hostname.toLowerCase();

  if (host === 'www.github.com') {
    return 'Remove www from the host. Use https://github.com/owner/repo/pull/123.';
  }

  if (host !== 'github.com') {
    return 'Only public GitHub pull requests are supported. This link is not on github.com.';
  }

  const parts = url.pathname.split('/').filter(Boolean);

  if (parts[2] === 'issues') {
    return 'That is a GitHub issue, not a pull request. Paste the pull request URL, which contains /pull/.';
  }

  if (parts[2] === 'pulls') {
    return 'That is the pull request list, not one pull request. Open a pull request and copy its URL.';
  }

  if (parts[2] === 'pull' && parts[4]) {
    return 'Remove the extra path after the pull request number. Use https://github.com/owner/repo/pull/123.';
  }

  return 'That GitHub link is not a pull request. Use https://github.com/owner/repo/pull/123.';
}

export function parsePullRequestUrl(value: string): ParsedPullRequest | null {
  const trimmed = value.trim();
  const match = PULL_REQUEST_URL.exec(trimmed);

  if (!match) {
    return null;
  }

  const owner = match[1];
  const repo = match[2];
  const numberText = match[3];

  if (!owner || !repo || !numberText) {
    return null;
  }

  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    return null;
  }

  const number = Number(numberText);

  if (!Number.isInteger(number) || number < 1) {
    return null;
  }

  return {
    owner,
    repo,
    number,
    url: `https://github.com/${owner}/${repo}/pull/${number}`,
  };
}
