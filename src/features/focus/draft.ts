import { APP_CONFIG } from '@/config/app.config';
import type { FocusTaskInput } from '@/features/focus/types';

export type FocusDraftTask = FocusTaskInput;

export const DEFAULT_FOCUS_TASKS: FocusDraftTask[] = [
  { id: 'task-tests', title: 'Write the failing test', priority: 'high', estimateMinutes: 25 },
  { id: 'task-review', title: 'Review the risky diff', priority: 'medium', estimateMinutes: 20 },
  { id: 'task-notes', title: 'Update the handoff notes', priority: 'low', estimateMinutes: 15 },
];

const DEFAULT_FOCUS_TASK_IDS = new Set(DEFAULT_FOCUS_TASKS.map((task) => task.id));

export function isDefaultFocusTask(id: string): boolean {
  return DEFAULT_FOCUS_TASK_IDS.has(id);
}

export function tasksForPlan(tasks: FocusDraftTask[]): FocusDraftTask[] {
  return tasks
    .map((task) => ({ ...task, title: task.title.trim() }))
    .filter((task) => task.title.length > 0);
}

export function validateFocusDraft(
  availableMinutes: number,
  tasks: FocusDraftTask[],
): string | null {
  if (!Number.isInteger(availableMinutes) || availableMinutes < 15 || availableMinutes > 480) {
    return 'Available time must be between 15 and 480 minutes.';
  }

  const ready = tasksForPlan(tasks);

  if (ready.length === 0) {
    return 'Add at least one task with a title.';
  }

  if (ready.length > APP_CONFIG.limits.maxTasks) {
    return 'You can schedule at most 12 tasks.';
  }

  const invalidEstimate = ready.some(
    (task) =>
      !Number.isInteger(task.estimateMinutes) ||
      task.estimateMinutes < 5 ||
      task.estimateMinutes > 240,
  );

  if (invalidEstimate) {
    return 'Each estimate must be between 5 and 240 minutes.';
  }

  const invalidTitle = ready.some((task) => task.title.length > 120 || task.id.trim().length === 0);

  if (invalidTitle) {
    return 'Each task needs a title of 120 characters or fewer.';
  }

  return null;
}
