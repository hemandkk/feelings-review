import { describe, expect, it } from 'vitest';

import { focusRequestSchema } from '@/features/focus/schemas';
import { planFocus } from '@/features/focus/server/focus.service';
import type { FocusTaskInput } from '@/features/focus/types';

function task(
  overrides: Partial<FocusTaskInput> & Pick<FocusTaskInput, 'id' | 'title'>,
): FocusTaskInput {
  return {
    priority: 'medium',
    estimateMinutes: 20,
    ...overrides,
  };
}

describe('focus schedule', () => {
  it('places higher priority first, then the shorter estimate, then the original order', () => {
    const plan = planFocus({
      availableMinutes: 90,
      tasks: [
        task({ id: 'low', title: 'Notes', priority: 'low', estimateMinutes: 5 }),
        task({ id: 'later', title: 'Later equal', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'sooner', title: 'Sooner equal', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'short', title: 'Short fix', priority: 'high', estimateMinutes: 10 }),
        task({ id: 'medium', title: 'Review', priority: 'medium', estimateMinutes: 5 }),
      ],
    });

    expect(plan.blocks.map((block) => block.title)).toEqual([
      'Short fix',
      'Reset',
      'Later equal',
      'Reset',
      'Sooner equal',
      'Reset',
      'Review',
      'Reset',
      'Notes',
    ]);
    expect(plan.scheduledWorkMinutes).toBe(60);
    expect(plan.breakMinutes).toBe(20);
    expect(plan.deferred).toEqual([]);
    expect(plan.blocks.map((block) => block.startMinute)).toEqual([
      0, 10, 15, 35, 40, 60, 65, 70, 75,
    ]);
  });

  it('keeps the original order when priority and estimate are the same', () => {
    const plan = planFocus({
      availableMinutes: 90,
      tasks: [
        task({ id: 'b', title: 'Second', estimateMinutes: 20 }),
        task({ id: 'a', title: 'First', estimateMinutes: 20 }),
      ],
    });

    expect(plan.blocks.map((block) => block.title)).toEqual(['Second', 'Reset', 'First']);
    expect(plan.blocks.map((block) => [block.startMinute, block.durationMinutes])).toEqual([
      [0, 20],
      [20, 5],
      [25, 20],
    ]);
  });

  it('does not insert a reset when fewer than 15 minutes would remain', () => {
    const plan = planFocus({
      availableMinutes: 60,
      tasks: [
        task({ id: 'bug', title: 'Bugfix', priority: 'high', estimateMinutes: 50 }),
        task({ id: 'docs', title: 'Docs', priority: 'low', estimateMinutes: 20 }),
      ],
    });

    expect(plan.blocks.map((block) => block.title)).toEqual(['Bugfix', 'Docs']);
    expect(plan.blocks[1]).toMatchObject({ durationMinutes: 10, startMinute: 50 });
    expect(plan.breakMinutes).toBe(0);
    expect(plan.scheduledWorkMinutes).toBe(60);
    expect(plan.deferred).toEqual([
      { id: 'docs', title: 'Docs', priority: 'low', unscheduledMinutes: 10 },
    ]);
  });

  it('defers a later task completely when fewer than 10 minutes remain', () => {
    const plan = planFocus({
      availableMinutes: 25,
      tasks: [
        task({ id: 'bug', title: 'Bugfix', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'docs', title: 'Docs', priority: 'low', estimateMinutes: 30 }),
      ],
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
    expect(plan.deferred).toEqual([
      { id: 'docs', title: 'Docs', priority: 'low', unscheduledMinutes: 30 },
    ]);
    expect(plan.breakMinutes).toBe(0);
  });

  it('schedules a 10 minute remainder without a reset, and inserts a reset at exactly 15', () => {
    const withoutReset = planFocus({
      availableMinutes: 30,
      tasks: [
        task({ id: 'a', title: 'First', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'b', title: 'Second', priority: 'medium', estimateMinutes: 25 }),
      ],
    });
    const withReset = planFocus({
      availableMinutes: 35,
      tasks: [
        task({ id: 'a', title: 'First', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'b', title: 'Second', priority: 'medium', estimateMinutes: 25 }),
      ],
    });

    expect(withoutReset.blocks.map((block) => block.title)).toEqual(['First', 'Second']);
    expect(withoutReset.deferred[0]?.unscheduledMinutes).toBe(15);
    expect(withReset.blocks.map((block) => block.title)).toEqual(['First', 'Reset', 'Second']);
    expect(withReset.breakMinutes).toBe(5);
    expect(withReset.deferred[0]?.unscheduledMinutes).toBe(15);
    expect(withReset.scheduledWorkMinutes).toBe(30);
  });

  it('does not add a trailing reset after the final task', () => {
    const plan = planFocus({
      availableMinutes: 120,
      tasks: [task({ id: 'only', title: 'Only task', priority: 'high', estimateMinutes: 25 })],
    });

    expect(plan.blocks).toHaveLength(1);
    expect(plan.breakMinutes).toBe(0);
    expect(plan.deferred).toEqual([]);
    expect(plan.rationale).toContain('25 minutes of work');
    expect(plan.rationale).toContain('0 minutes of resets');
  });

  it('defers every task when the window is below 10 minutes and when the window is already full', () => {
    const tooSmall = planFocus({
      availableMinutes: 9,
      tasks: [
        task({ id: 'a', title: 'Alpha', estimateMinutes: 15 }),
        task({ id: 'b', title: 'Beta', estimateMinutes: 15 }),
      ],
    });
    const full = planFocus({
      availableMinutes: 20,
      tasks: [
        task({ id: 'a', title: 'Alpha', priority: 'high', estimateMinutes: 20 }),
        task({ id: 'b', title: 'Beta', priority: 'low', estimateMinutes: 20 }),
      ],
    });

    expect(tooSmall.blocks).toEqual([]);
    expect(tooSmall.scheduledWorkMinutes).toBe(0);
    expect(tooSmall.deferred.map((item) => item.unscheduledMinutes)).toEqual([15, 15]);
    expect(full.blocks.map((block) => block.title)).toEqual(['Alpha']);
    expect(full.deferred).toEqual([
      { id: 'b', title: 'Beta', priority: 'low', unscheduledMinutes: 20 },
    ]);
  });

  it('splits the first task and defers everything that follows when no time remains', () => {
    const plan = planFocus({
      availableMinutes: 15,
      tasks: [
        task({ id: 'long', title: 'Long task', priority: 'high', estimateMinutes: 40 }),
        task({ id: 'next', title: 'Next task', priority: 'medium', estimateMinutes: 20 }),
      ],
    });

    expect(plan.blocks).toEqual([
      {
        kind: 'task',
        id: 'long',
        title: 'Long task',
        priority: 'high',
        startMinute: 0,
        durationMinutes: 15,
      },
    ]);
    expect(plan.deferred).toEqual([
      { id: 'long', title: 'Long task', priority: 'high', unscheduledMinutes: 25 },
      { id: 'next', title: 'Next task', priority: 'medium', unscheduledMinutes: 20 },
    ]);
    expect(plan.breakMinutes).toBe(0);
  });

  it('returns an empty schedule for an empty task list', () => {
    const plan = planFocus({ availableMinutes: 60, tasks: [] });

    expect(plan.blocks).toEqual([]);
    expect(plan.deferred).toEqual([]);
    expect(plan.scheduledWorkMinutes).toBe(0);
    expect(plan.breakMinutes).toBe(0);
    expect(plan.availableMinutes).toBe(60);
  });
});

describe('focus request schema', () => {
  const validTask = {
    id: 'task-1',
    title: 'Write notes',
    priority: 'low',
    estimateMinutes: 15,
  };

  it('accepts the boundary values', () => {
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 15,
        tasks: [{ ...validTask, estimateMinutes: 5 }],
      }).success,
    ).toBe(true);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 480,
        tasks: [{ ...validTask, estimateMinutes: 240, title: '  trimmed  ' }],
      }).success,
    ).toBe(true);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: Array.from({ length: 12 }, (_, index) => ({ ...validTask, id: `task-${index}` })),
      }).success,
    ).toBe(true);
  });

  it('rejects unavailable time, bad estimates, empty titles, and too many tasks', () => {
    expect(focusRequestSchema.safeParse({ availableMinutes: 14, tasks: [validTask] }).success).toBe(
      false,
    );
    expect(
      focusRequestSchema.safeParse({ availableMinutes: 481, tasks: [validTask] }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({ availableMinutes: 15.5, tasks: [validTask] }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, estimateMinutes: 4 }],
      }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, estimateMinutes: 241 }],
      }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, estimateMinutes: 15.5 }],
      }).success,
    ).toBe(false);
    expect(focusRequestSchema.safeParse({ availableMinutes: 60, tasks: [] }).success).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, title: '   ' }],
      }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, priority: 'urgent' }],
      }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: [{ ...validTask, id: '' }],
      }).success,
    ).toBe(false);
    expect(
      focusRequestSchema.safeParse({
        availableMinutes: 60,
        tasks: Array.from({ length: 13 }, (_, index) => ({ ...validTask, id: `task-${index}` })),
      }).success,
    ).toBe(false);
  });
});
