import { Suspense } from 'react';

import { requirePagePermission } from '@/dal/auth.dal';
import { FocusPlanner } from '@/features/focus/components/focus-planner';

export const metadata = {
  title: 'Focus Planner',
};

export default function FocusPage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading focus planner</p>}>
      <FocusContent />
    </Suspense>
  );
}

async function FocusContent() {
  await requirePagePermission('focus:use');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-sm font-medium">Calculated schedule</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Smart Focus Planner</h1>
        <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
          The plan is computed from the tasks you submit. Checked blocks clear when you reload, and
          the schedule is not saved.
        </p>
      </div>
      <FocusPlanner />
    </div>
  );
}
