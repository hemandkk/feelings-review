import { describe, expect, it } from 'vitest';

import { APP_CONFIG } from '@/config/app.config';
import {
  DEFAULT_FOCUS_TASKS,
  isDefaultFocusTask,
  tasksForPlan,
  validateFocusDraft,
  type FocusDraftTask,
} from '@/features/focus/draft';

function task(overrides: Partial<FocusDraftTask> = {}): FocusDraftTask {
  return {
    id: 'task-1',
    title: 'Write notes',
    priority: 'medium',
    estimateMinutes: 25,
    ...overrides,
  };
}

describe('focus draft rules', () => {
  it('treats only the starter tasks as permanent', () => {
    expect(DEFAULT_FOCUS_TASKS.map((item) => item.id)).toEqual([
      'task-tests',
      'task-review',
      'task-notes',
    ]);
    expect(isDefaultFocusTask('task-tests')).toBe(true);
    expect(isDefaultFocusTask('task-review')).toBe(true);
    expect(isDefaultFocusTask('task-notes')).toBe(true);
    expect(isDefaultFocusTask(crypto.randomUUID())).toBe(false);
  });

  it('drops blank titles and trims the titles that are sent', () => {
    expect(
      tasksForPlan([
        task({ id: 'kept', title: '  Bugfix  ' }),
        task({ id: 'blank', title: '   ' }),
        task({ id: 'empty', title: '' }),
      ]),
    ).toEqual([task({ id: 'kept', title: 'Bugfix' })]);
  });

  it('accepts the available-time boundaries and rejects values outside them', () => {
    expect(validateFocusDraft(15, [task()])).toBeNull();
    expect(validateFocusDraft(480, [task()])).toBeNull();
    expect(validateFocusDraft(14, [task()])).toBe(
      'Available time must be between 15 and 480 minutes.',
    );
    expect(validateFocusDraft(481, [task()])).toBe(
      'Available time must be between 15 and 480 minutes.',
    );
    expect(validateFocusDraft(15.5, [task()])).toBe(
      'Available time must be between 15 and 480 minutes.',
    );
    expect(validateFocusDraft(Number.NaN, [task()])).toBe(
      'Available time must be between 15 and 480 minutes.',
    );
    expect(validateFocusDraft(0, [task()])).toBe(
      'Available time must be between 15 and 480 minutes.',
    );
  });

  it('requires a titled task and caps the schedule at 12 tasks', () => {
    expect(validateFocusDraft(60, [task({ title: '   ' })])).toBe(
      'Add at least one task with a title.',
    );
    expect(validateFocusDraft(60, [])).toBe('Add at least one task with a title.');

    const twelve = Array.from({ length: APP_CONFIG.limits.maxTasks }, (_, index) =>
      task({ id: `task-${index}`, title: `Task ${index}` }),
    );
    expect(validateFocusDraft(60, twelve)).toBeNull();
    expect(validateFocusDraft(60, [...twelve, task({ id: 'extra', title: 'Extra' })])).toBe(
      'You can schedule at most 12 tasks.',
    );
    expect(
      validateFocusDraft(60, [...twelve, task({ id: 'blank-extra', title: '  ' })]),
    ).toBeNull();
  });

  it('accepts estimate boundaries and rejects estimates outside 5 to 240', () => {
    expect(validateFocusDraft(60, [task({ estimateMinutes: 5 })])).toBeNull();
    expect(validateFocusDraft(60, [task({ estimateMinutes: 240 })])).toBeNull();
    expect(validateFocusDraft(60, [task({ estimateMinutes: 4 })])).toBe(
      'Each estimate must be between 5 and 240 minutes.',
    );
    expect(validateFocusDraft(60, [task({ estimateMinutes: 241 })])).toBe(
      'Each estimate must be between 5 and 240 minutes.',
    );
    expect(validateFocusDraft(60, [task({ estimateMinutes: 25.5 })])).toBe(
      'Each estimate must be between 5 and 240 minutes.',
    );
    expect(validateFocusDraft(60, [task({ estimateMinutes: Number.NaN })])).toBe(
      'Each estimate must be between 5 and 240 minutes.',
    );
  });

  it('rejects an oversized title and an empty id', () => {
    expect(validateFocusDraft(60, [task({ title: 'a'.repeat(120) })])).toBeNull();
    expect(validateFocusDraft(60, [task({ title: 'a'.repeat(121) })])).toBe(
      'Each task needs a title of 120 characters or fewer.',
    );
    expect(validateFocusDraft(60, [task({ id: '   ' })])).toBe(
      'Each task needs a title of 120 characters or fewer.',
    );
  });
});
