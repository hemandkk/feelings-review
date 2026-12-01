import { Suspense } from 'react';

import { requirePagePermission } from '@/dal/auth.dal';
import { PullRequestReview } from '@/features/pr-review/components/pr-review';

export const metadata = {
  title: 'PR Review',
};

export default function PullRequestReviewPage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading pull request review</p>}>
      <ReviewContent />
    </Suspense>
  );
}

async function ReviewContent() {
  await requirePagePermission('reviews:create');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-sm font-medium">GitHub and Gemini</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">PR Review Assistant</h1>
        <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
          DevPulse reads a public pull request from GitHub, builds a bounded code context, and asks
          the configured provider for a structured review. If Gemini fails, the app shows the error
          instead of substituting a mock review.
        </p>
      </div>
      <PullRequestReview />
    </div>
  );
}
