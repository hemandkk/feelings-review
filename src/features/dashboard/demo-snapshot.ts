export const DEMO_DASHBOARD_SNAPSHOT = {
  kind: 'demonstration' as const,
  title: 'Demonstration snapshot',
  disclaimer:
    'These figures are sample labels for the assessment demo. They are not calculated from your activity, and DevPulse does not store historical analytics.',
  metrics: [
    {
      label: 'Sample open reviews',
      value: '—',
      note: 'Not tracked. Reviews stay in the current browser session only.',
    },
    {
      label: 'Sample focus blocks',
      value: '—',
      note: 'Not tracked. Planner progress stays in this browser.',
    },
    {
      label: 'Sample mood check-ins',
      value: '—',
      note: 'Not tracked. Mood messages are not saved.',
    },
  ],
};
