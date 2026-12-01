import { Suspense } from 'react';

import { requirePagePermission } from '@/dal/auth.dal';
import { MoodCompanion } from '@/features/mood/components/mood-companion';

export const metadata = {
  title: 'Mood Companion',
};

export default function MoodPage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading mood companion</p>}>
      <MoodContent />
    </Suspense>
  );
}

async function MoodContent() {
  await requirePagePermission('mood:use');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-sm font-medium">Mock companion</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Mood Companion</h1>
        <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
          The server returns exactly three suggestions for what you write. It does not call an AI
          provider and it does not keep the message.
        </p>
      </div>
      <MoodCompanion />
    </div>
  );
}
