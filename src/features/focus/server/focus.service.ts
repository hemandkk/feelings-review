import type { FocusPlan, FocusTaskInput, Priority } from '@/features/focus/types';

const PRIORITY_RANK: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const BREAK_MINUTES = 5;
const MIN_USEFUL_MINUTES = 10;

export function planFocus(input: { availableMinutes: number; tasks: FocusTaskInput[] }): FocusPlan {
  const ordered = input.tasks.map((task, index) => ({ task, index }));

  ordered.sort((left, right) => {
    const byPriority = PRIORITY_RANK[left.task.priority] - PRIORITY_RANK[right.task.priority];

    if (byPriority !== 0) {
      return byPriority;
    }

    if (left.task.estimateMinutes !== right.task.estimateMinutes) {
      return left.task.estimateMinutes - right.task.estimateMinutes;
    }

    return left.index - right.index;
  });

  let cursor = 0;
  let remaining = input.availableMinutes;
  let scheduledWorkMinutes = 0;
  let breakMinutes = 0;
  const blocks: FocusPlan['blocks'] = [];
  const deferred: FocusPlan['deferred'] = [];

  ordered.forEach((entry, position) => {
    const task = entry.task;

    if (remaining < MIN_USEFUL_MINUTES) {
      deferred.push({
        id: task.id,
        title: task.title,
        priority: task.priority,
        unscheduledMinutes: task.estimateMinutes,
      });
      return;
    }

    const scheduled = Math.min(task.estimateMinutes, remaining);

    blocks.push({
      kind: 'task',
      id: task.id,
      title: task.title,
      priority: task.priority,
      startMinute: cursor,
      durationMinutes: scheduled,
    });

    cursor += scheduled;
    remaining -= scheduled;
    scheduledWorkMinutes += scheduled;

    const unscheduled = task.estimateMinutes - scheduled;

    if (unscheduled > 0) {
      deferred.push({
        id: task.id,
        title: task.title,
        priority: task.priority,
        unscheduledMinutes: unscheduled,
      });
    }

    const laterTasks = ordered.slice(position + 1);
    const canInsertBreak = remaining >= BREAK_MINUTES + MIN_USEFUL_MINUTES && laterTasks.length > 0;

    if (canInsertBreak) {
      blocks.push({
        kind: 'break',
        title: 'Reset',
        startMinute: cursor,
        durationMinutes: BREAK_MINUTES,
      });
      cursor += BREAK_MINUTES;
      remaining -= BREAK_MINUTES;
      breakMinutes += BREAK_MINUTES;
    }
  });

  return {
    availableMinutes: input.availableMinutes,
    scheduledWorkMinutes,
    breakMinutes,
    blocks,
    deferred,
    rationale: `Tasks are ordered by priority, then by shorter estimates. Scheduled ${scheduledWorkMinutes} minutes of work and ${breakMinutes} minutes of resets inside ${input.availableMinutes} available minutes. A 5 minute reset is inserted between tasks only when at least 10 minutes would remain afterwards.`,
  };
}
