export const APP_CONFIG = {
  name: process.env.NEXT_PUBLIC_APP_NAME || 'DevPulse',
  description: 'Developer well-being and intelligent code review',

  navigation: [
    {
      label: 'Dashboard',
      href: '/dashboard',
    },
    {
      label: 'Mood Companion',
      href: '/mood',
    },
    {
      label: 'Focus Planner',
      href: '/focus',
    },
    {
      label: 'PR Review',
      href: '/pr-review',
    },
  ],

  limits: {
    moodMessageLength: 500,
    maxTasks: 12,
    maxPullRequestFiles: 20,
    maxSourceFiles: 5,
    maxCodeContextLength: 60_000,
    maxPatchCharacters: 4_000,
    maxSourceCharacters: 8_000,
    externalRequestTimeoutMs: 15_000,
    githubContentTimeoutMs: 10_000,
    reviewClientTimeoutMs: 58_000,
    reviewBudgetMaxMs: 50_000,
    prReviewMaxDurationSeconds: 60,
  },

  rateLimit: {
    login: { limit: 8, windowMs: 15 * 60 * 1000 },
    mood: { limit: 30, windowMs: 10 * 60 * 1000 },
    prReview: { limit: 5, windowMs: 10 * 60 * 1000 },
  },

  query: {
    staleTime: 60_000,
    gcTime: 300_000,
  },
} as const;
