'use client';

import { useState } from 'react';

import { usePullRequestReview } from '@/features/pr-review/hooks/use-pr-review';
import type { ReviewOutput } from '@/lib/ai/types';
import { ApiError } from '@/lib/api/browser';
import { describePullRequestUrl } from '@/lib/github/url';

const SEVERITY_STYLE = {
  low: 'bg-paper text-ink',
  medium: 'bg-warn-bg text-warn',
  high: 'bg-danger/15 text-danger',
  critical: 'bg-danger text-accent-ink',
} as const;

const RECOMMENDATION_STYLE: Record<
  ReviewOutput['recommendation'],
  { label: string; className: string }
> = {
  approve: {
    label: 'Approve',
    className: 'border-ok/40 bg-ok-bg text-ok',
  },
  comment: {
    label: 'Comment',
    className: 'border-warn/40 bg-warn-bg text-warn',
  },
  request_changes: {
    label: 'Request changes',
    className: 'border-danger/40 bg-danger/15 text-danger',
  },
};

export function PullRequestReview() {
  const [url, setUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = usePullRequestReview();
  const result = mutation.data;
  const alertMessage =
    formError ??
    (mutation.isError
      ? mutation.error instanceof ApiError
        ? mutation.error.message
        : 'The review request failed.'
      : null);

  return (
    <div className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const problem = describePullRequestUrl(url);

          if (problem) {
            mutation.reset();
            setFormError(problem);
            return;
          }

          setFormError(null);
          void mutation.mutateAsync(url).catch(() => undefined);
        }}
      >
        <label htmlFor="pr-url" className="block text-sm font-medium">
          Public GitHub pull request URL
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="pr-url"
            type="url"
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com/vercel/next.js/pull/12345"
            className="border-line bg-card w-full rounded-xl border px-3 py-2"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="bg-accent text-accent-ink rounded-full px-4 py-2 font-medium disabled:opacity-60"
          >
            {mutation.isPending ? 'Reviewing' : 'Review pull request'}
          </button>
        </div>
        <p className="text-muted text-sm">
          Generated reviews stay in this browser session. They are not permanently saved.
        </p>
      </form>

      {mutation.isPending ? (
        <p aria-live="polite" className="border-line bg-card rounded-2xl border px-4 py-6 text-sm">
          Reading the pull request and preparing the review. This can take several seconds.
        </p>
      ) : null}

      {alertMessage ? (
        <div role="alert" className="border-danger/30 bg-danger/10 rounded-2xl border p-4">
          <p className="font-medium">The review did not finish.</p>
          <p className="mt-1 text-sm">{alertMessage}</p>
          {formError ? null : (
            <button
              type="button"
              className="bg-ink text-paper mt-3 rounded-full px-4 py-2 text-sm"
              onClick={() => {
                void mutation.mutateAsync(url).catch(() => undefined);
              }}
            >
              Retry
            </button>
          )}
        </div>
      ) : null}

      {result ? (
        <section className="space-y-4">
          <div className="border-line bg-card rounded-3xl border p-5">
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span className="bg-paper rounded-full px-2 py-1">
                {result.provider === 'gemini' ? 'Gemini review' : 'Mock AI demonstration'}
              </span>
              <span className="bg-paper rounded-full px-2 py-1">
                {result.githubMode === 'live' ? 'Live GitHub data' : 'Offline GitHub demonstration'}
              </span>
              <span className="bg-paper rounded-full px-2 py-1">Not saved</span>
            </div>
            <h2 className="mt-3 text-2xl font-semibold">{result.pullRequest.title}</h2>
            <p className="text-muted mt-1 text-sm">
              {result.pullRequest.author} · {result.pullRequest.baseRef} ←{' '}
              {result.pullRequest.headRef} · {result.pullRequest.changedFiles} files · +
              {result.pullRequest.additions} / -{result.pullRequest.deletions}
            </p>
            <p className="text-muted mt-3 text-sm">{result.notice}</p>
            {result.githubMode === 'offline' ? (
              <p className="bg-paper mt-3 rounded-xl px-3 py-2 text-sm">
                Offline demonstration mode is active. The pull request metadata and code context are
                labelled fixtures, not the live GitHub pull request.
              </p>
            ) : null}
          </div>

          <Recommendation recommendation={result.review.recommendation} />

          <section className="border-line bg-card rounded-3xl border p-5">
            <h2 className="text-lg font-semibold">Summary</h2>
            <p className="mt-3 text-sm leading-6">{result.review.summary}</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Findings</h2>
            {result.review.findings.length === 0 ? (
              <p className="text-muted text-sm">No findings were returned.</p>
            ) : null}
            {result.review.findings.map((finding) => (
              <article
                key={`${finding.title}-${finding.evidence}`}
                className="border-line bg-card rounded-2xl border p-4"
              >
                <p
                  className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${SEVERITY_STYLE[finding.severity]}`}
                >
                  {finding.severity}
                </p>
                <h3 className="mt-2 text-lg font-semibold">{finding.title}</h3>
                <p className="mt-2 text-sm leading-6">{finding.body}</p>
                <p className="mt-3 text-sm">
                  <span className="font-medium">Evidence. </span>
                  {finding.filePath ? (
                    <span className="font-mono text-xs">{finding.filePath}: </span>
                  ) : null}
                  {finding.evidence}
                </p>
              </article>
            ))}
          </section>

          <div className="border-line bg-card rounded-2xl border p-4">
            <h3 className="font-semibold">Limitations</h3>
            <ul className="text-muted mt-2 list-disc space-y-1 pl-5 text-sm">
              {result.review.limitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
              <li>
                Included files: {result.context.filesIncluded.join(', ') || 'none'}. Surrounding
                source: {result.context.sourceFiles.join(', ') || 'none'}.
              </li>
              {result.context.truncated ? (
                <li>The code context was truncated before review.</li>
              ) : null}
            </ul>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Recommendation({ recommendation }: { recommendation: ReviewOutput['recommendation'] }) {
  const style = RECOMMENDATION_STYLE[recommendation];

  return (
    <section className={`rounded-3xl border p-5 ${style.className}`}>
      <h2 className="text-sm font-medium tracking-wide uppercase">AI recommendation</h2>
      <p className="mt-2 text-2xl font-semibold">{style.label}</p>
      <p className="mt-2 text-sm">This is a model suggestion, not a GitHub review action.</p>
    </section>
  );
}
