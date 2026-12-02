import 'server-only';

import { APP_CONFIG } from '@/config/app.config';
import { buildReviewContext, type ContextFile } from '@/features/pr-review/server/context-builder';
import { loadFileSource, loadPullRequest } from '@/features/pr-review/server/github.repository';
import type { AiProvider, ReviewOutput } from '@/lib/ai/types';
import { getAiProvider } from '@/lib/ai/provider';
import type { Session } from '@/lib/auth/constants';
import { hasPermission } from '@/lib/auth/permissions';
import { describePullRequestUrl, parsePullRequestUrl } from '@/lib/github/url';
import { AppError } from '@/lib/http/errors';

const REVIEW_NOTICE =
  'This review exists only in the current browser session and is not saved on the server.';

function restrictFindingPaths(review: ReviewOutput, files: string[]): ReviewOutput {
  const allowed = new Set(files);
  let removedPath = false;
  const findings = review.findings.map((finding) => {
    if (!finding.filePath || allowed.has(finding.filePath)) {
      return finding;
    }

    removedPath = true;
    const { filePath: _ignored, ...rest } = finding;
    return rest;
  });

  if (!removedPath) {
    return { ...review, findings };
  }

  return {
    ...review,
    findings,
    limitations: [
      ...review.limitations,
      'A finding named a file that was not in the reviewed context, so that path was removed.',
    ].slice(0, 8),
  };
}

export type PullRequestReview = {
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

type ReviewDependencies = {
  ai?: AiProvider;
  signalFor?: (capMs: number) => AbortSignal;
};

export async function createPullRequestReview(
  session: Session,
  url: string,
  dependencies: ReviewDependencies = {},
): Promise<PullRequestReview> {
  if (!hasPermission(session.role, 'reviews:create')) {
    throw new AppError('You do not have access to this operation.', 403, 'forbidden');
  }

  const urlProblem = describePullRequestUrl(url);
  const parsed = parsePullRequestUrl(url);

  if (urlProblem || !parsed) {
    throw new AppError(
      urlProblem ?? 'Enter a public GitHub pull request URL.',
      400,
      'invalid_pull_request_url',
    );
  }

  const signalFor = dependencies.signalFor ?? ((capMs: number) => AbortSignal.timeout(capMs));
  const snapshot = await loadPullRequest(parsed, signalFor);
  const sourceTargets = [...snapshot.files]
    .filter((file) => file.patch)
    .sort((left, right) => right.additions + right.deletions - (left.additions + left.deletions))
    .slice(0, APP_CONFIG.limits.maxSourceFiles);
  const sources = new Map<string, string | null>();

  await Promise.all(
    sourceTargets.map(async (file) => {
      try {
        const source = await loadFileSource(
          snapshot,
          file.filename,
          signalFor(APP_CONFIG.limits.githubContentTimeoutMs),
        );
        sources.set(file.filename, source);
      } catch (error) {
        if (error instanceof AppError && error.code === 'deadline_exceeded') {
          sources.set(file.filename, null);
          return;
        }

        if (error instanceof AppError && error.code === 'github_timeout') {
          sources.set(file.filename, null);
          return;
        }

        throw error;
      }
    }),
  );

  const contextFiles: ContextFile[] = snapshot.files.map((file) => ({
    ...file,
    source: sources.get(file.filename) ?? null,
  }));
  const context = buildReviewContext(contextFiles);
  const provider = dependencies.ai ?? (await getAiProvider());
  const review = restrictFindingPaths(
    await provider.review(
      {
        pullRequestTitle: snapshot.title,
        pullRequestUrl: parsed.url,
        context: context.text,
        truncated: context.truncated,
      },
      signalFor(APP_CONFIG.limits.reviewBudgetMaxMs),
    ),
    context.included,
  );

  return {
    provider: provider.name,
    githubMode: snapshot.mode,
    persisted: false,
    notice: REVIEW_NOTICE,
    pullRequest: {
      url: parsed.url,
      title: snapshot.title,
      author: snapshot.author,
      baseRef: snapshot.baseRef,
      headRef: snapshot.headRef,
      state: snapshot.state,
      changedFiles: snapshot.changedFiles,
      additions: snapshot.additions,
      deletions: snapshot.deletions,
    },
    context: {
      filesIncluded: context.included,
      filesSkipped: context.skipped,
      sourceFiles: context.sourceFiles,
      truncated: context.truncated,
    },
    review,
  };
}
