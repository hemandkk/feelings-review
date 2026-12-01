export type ParsedPullRequest = {
  owner: string;
  repo: string;
  number: number;
  url: string;
};

const PULL_REQUEST_URL =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)\/?(?:\?.*)?(?:#.*)?$/;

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
