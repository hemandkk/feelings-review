import { describe, expect, it } from 'vitest';

import { APP_CONFIG } from '@/config/app.config';
import { shouldUseSecureCookie } from '@/lib/auth/cookie-policy';
import { hasPermission, permissionsForRole } from '@/lib/auth/permissions';
import { planFocus } from '@/features/focus/server/focus.service';
import { buildMoodSuggestions, detectMoodCategory } from '@/features/mood/server/mood.provider';
import { describePullRequestUrl, parsePullRequestUrl } from '@/lib/github/url';
import {
  buildReviewContext,
  extractSurroundingSource,
} from '@/features/pr-review/server/context-builder';
import { enforceRateLimit } from '@/lib/http/rate-limit';

describe('session cookie policy', () => {
  it('keeps local HTTP cookies usable and forces Secure on Vercel', () => {
    expect(shouldUseSecureCookie({ appUrl: 'http://localhost:3000', vercel: false })).toBe(false);
    expect(shouldUseSecureCookie({ appUrl: 'https://devpulse.example', vercel: false })).toBe(true);
    expect(shouldUseSecureCookie({ appUrl: 'http://localhost:3000', vercel: true })).toBe(true);
  });
});

describe('authorization', () => {
  it('gives the developer review access and withholds it from a viewer', () => {
    expect(hasPermission('developer', 'reviews:create')).toBe(true);
    expect(hasPermission('viewer', 'reviews:create')).toBe(false);
    expect(permissionsForRole('viewer')).toContain('focus:use');
  });
});

describe('focus planner', () => {
  it('schedules higher priority work first and defers what does not fit', () => {
    const plan = planFocus({
      availableMinutes: 60,
      tasks: [
        { id: 'docs', title: 'Docs', priority: 'low', estimateMinutes: 20 },
        { id: 'bug', title: 'Bugfix', priority: 'high', estimateMinutes: 30 },
        { id: 'tests', title: 'Write tests', priority: 'high', estimateMinutes: 25 },
      ],
    });

    expect(plan.blocks.map((block) => block.title)).toEqual(['Write tests', 'Reset', 'Bugfix']);
    expect(plan.scheduledWorkMinutes).toBe(55);
    expect(plan.breakMinutes).toBe(5);
    expect(plan.deferred).toEqual([
      { id: 'docs', title: 'Docs', priority: 'low', unscheduledMinutes: 20 },
    ]);
    expect(plan.rationale).toContain('55 minutes of work');
  });

  it('splits a task that is longer than the available time', () => {
    const plan = planFocus({
      availableMinutes: 20,
      tasks: [{ id: 'bug', title: 'Bugfix', priority: 'high', estimateMinutes: 25 }],
    });

    expect(plan.blocks).toEqual([
      {
        kind: 'task',
        id: 'bug',
        title: 'Bugfix',
        priority: 'high',
        startMinute: 0,
        durationMinutes: 20,
      },
    ]);
    expect(plan.deferred[0]?.unscheduledMinutes).toBe(5);
  });
});

describe('mood companion', () => {
  it('returns exactly three suggestions that follow the message', () => {
    expect(detectMoodCategory('I am exhausted after the deploy')).toBe('fatigue');
    const tired = buildMoodSuggestions('I am exhausted after the deploy');
    const stuck = buildMoodSuggestions('I am stuck on a bug');

    expect(tired).toHaveLength(3);
    expect(stuck).toHaveLength(3);
    expect(tired[0]?.id).not.toBe(stuck[0]?.id);
  });
});

describe('GitHub pull request URLs', () => {
  it('accepts a public pull request URL and rejects other hosts', () => {
    expect(parsePullRequestUrl('https://github.com/vercel/next.js/pull/123')).toEqual({
      owner: 'vercel',
      repo: 'next.js',
      number: 123,
      url: 'https://github.com/vercel/next.js/pull/123',
    });
    expect(parsePullRequestUrl('https://github.com/vercel/next.js/pull/123/files')).toBeNull();
    expect(parsePullRequestUrl('http://github.com/vercel/next.js/pull/123')).toBeNull();
    expect(parsePullRequestUrl('https://gitlab.com/vercel/next.js/pull/123')).toBeNull();
  });

  it('explains why a link cannot be reviewed', () => {
    expect(describePullRequestUrl('https://github.com/vercel/next.js/pull/123')).toBeNull();
    expect(describePullRequestUrl('')).toBe('Enter a public GitHub pull request URL.');
    expect(describePullRequestUrl('not a url')).toMatch(/not a valid URL/);
    expect(describePullRequestUrl('http://github.com/vercel/next.js/pull/123')).toMatch(/https:/);
    expect(describePullRequestUrl('https://gitlab.com/vercel/next.js/pull/123')).toMatch(
      /not on github.com/,
    );
    expect(describePullRequestUrl('https://www.github.com/vercel/next.js/pull/123')).toMatch(
      /Remove www/,
    );
    expect(describePullRequestUrl('https://github.com/vercel/next.js/issues/123')).toMatch(
      /issue, not a pull request/,
    );
    expect(describePullRequestUrl('https://github.com/vercel/next.js/pulls')).toMatch(
      /pull request list/,
    );
    expect(describePullRequestUrl('https://github.com/vercel/next.js/pull/123/files')).toMatch(
      /extra path/,
    );
    expect(describePullRequestUrl('https://github.com/vercel/next.js')).toMatch(
      /not a pull request/,
    );
  });
});

describe('review context', () => {
  it('includes surrounding source and skips lockfiles', () => {
    const source = Array.from({ length: 40 }, (_, index) => `line ${index + 1}`).join('\n');
    const patch = '@@ -1,2 +10,3 @@\n context\n+line 11\n context\n';
    const context = buildReviewContext([
      {
        filename: 'package-lock.json',
        status: 'modified',
        additions: 10,
        deletions: 0,
        patch: '+lock',
      },
      {
        filename: 'src/parser.ts',
        status: 'modified',
        additions: 1,
        deletions: 0,
        patch,
        source,
      },
    ]);

    expect(context.included).toEqual(['src/parser.ts']);
    expect(context.skipped).toContain('package-lock.json');
    expect(context.sourceFiles).toEqual(['src/parser.ts']);
    expect(context.text).toContain('10:');
    expect(context.text).toContain('supplied diff is complete');
    expect(extractSurroundingSource(source, patch)).toContain('11:');
  });

  it('tells the model when the diff was truncated', () => {
    const context = buildReviewContext([
      {
        filename: 'src/long.ts',
        status: 'modified',
        additions: 1,
        deletions: 0,
        patch: 'x'.repeat(APP_CONFIG.limits.maxPatchCharacters + 20),
      },
    ]);

    expect(context.truncated).toBe(true);
    expect(context.text).toContain('diff was truncated');
  });
});

describe('rate limit', () => {
  it('blocks the request that exceeds the window', () => {
    expect(enforceRateLimit('demo', 2, 60_000).allowed).toBe(true);
    expect(enforceRateLimit('demo', 2, 60_000).allowed).toBe(true);
    const blocked = enforceRateLimit('demo', 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
