'use client';

import { useEffect, useState } from 'react';

import { APP_CONFIG } from '@/config/app.config';
import {
  DEFAULT_FOCUS_TASKS,
  isDefaultFocusTask,
  tasksForPlan,
  validateFocusDraft,
  type FocusDraftTask,
} from '@/features/focus/draft';
import { useFocusPlan } from '@/features/focus/hooks/use-focus-plan';
import type { Priority } from '@/features/focus/types';
import { ApiError } from '@/lib/api/browser';

const COMPLETION_STORAGE_KEY = 'devpulse.focus.completion';

export function FocusPlanner() {
  const [availableMinutes, setAvailableMinutes] = useState(90);
  const [tasks, setTasks] = useState<FocusDraftTask[]>(DEFAULT_FOCUS_TASKS);
  const [completion, setCompletion] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useFocusPlan();
  const plan = mutation.data?.plan;
  const atTaskLimit = tasks.length >= APP_CONFIG.limits.maxTasks;
  const alertMessage =
    formError ??
    (mutation.isError
      ? mutation.error instanceof ApiError
        ? mutation.error.message
        : 'The planner could not build a schedule.'
      : null);

  useEffect(() => {
    window.localStorage.removeItem(COMPLETION_STORAGE_KEY);
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <form
        className="border-line bg-card space-y-4 rounded-3xl border p-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const message = validateFocusDraft(availableMinutes, tasks);

          if (message) {
            setFormError(message);
            return;
          }

          setFormError(null);
          void mutation
            .mutateAsync({
              availableMinutes,
              tasks: tasksForPlan(tasks),
            })
            .catch(() => undefined);
        }}
      >
        <div>
          <label htmlFor="available-minutes" className="text-sm font-medium">
            Available minutes
          </label>
          <input
            id="available-minutes"
            type="number"
            min={15}
            max={480}
            value={Number.isNaN(availableMinutes) ? '' : availableMinutes}
            onChange={(event) => {
              const next = event.target.value;
              setAvailableMinutes(next === '' ? Number.NaN : Number(next));
            }}
            className="border-line bg-paper mt-1 w-full rounded-xl border px-3 py-2"
          />
        </div>
        <ul className="space-y-3">
          {tasks.map((task, index) => {
            const added = !isDefaultFocusTask(task.id);

            return (
              <li
                key={task.id}
                className="border-line grid gap-2 rounded-2xl border p-3 sm:grid-cols-6"
              >
                <label className="sr-only" htmlFor={`title-${task.id}`}>
                  Task title
                </label>
                <input
                  id={`title-${task.id}`}
                  value={task.title}
                  maxLength={120}
                  onChange={(event) => updateTask(index, { title: event.target.value })}
                  className="border-line bg-paper rounded-xl border px-3 py-2 sm:col-span-3"
                />
                <label className="sr-only" htmlFor={`priority-${task.id}`}>
                  Priority
                </label>
                <select
                  id={`priority-${task.id}`}
                  value={task.priority}
                  onChange={(event) =>
                    updateTask(index, { priority: event.target.value as Priority })
                  }
                  className="border-line bg-paper rounded-xl border px-3 py-2 sm:col-span-2"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <label className="sr-only" htmlFor={`estimate-${task.id}`}>
                  Estimate in minutes
                </label>
                <input
                  id={`estimate-${task.id}`}
                  type="number"
                  min={5}
                  max={240}
                  value={Number.isNaN(task.estimateMinutes) ? '' : task.estimateMinutes}
                  onChange={(event) => {
                    const next = event.target.value;
                    updateTask(index, {
                      estimateMinutes: next === '' ? Number.NaN : Number(next),
                    });
                  }}
                  className="border-line bg-paper rounded-xl border px-3 py-2"
                />
                {added ? (
                  <div className="flex justify-end sm:col-span-6">
                    <button
                      type="button"
                      className="text-danger text-sm"
                      aria-label={
                        task.title.trim() ? `Remove ${task.title.trim()}` : 'Remove new task'
                      }
                      onClick={() => removeTask(task.id)}
                    >
                      Remove
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="border-line rounded-full border px-4 py-2 text-sm disabled:opacity-60"
            disabled={atTaskLimit}
            onClick={() =>
              setTasks((current) =>
                current.length >= APP_CONFIG.limits.maxTasks
                  ? current
                  : [
                      ...current,
                      {
                        id: crypto.randomUUID(),
                        title: '',
                        priority: 'medium',
                        estimateMinutes: 25,
                      },
                    ],
              )
            }
          >
            Add task
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="bg-accent text-accent-ink rounded-full px-4 py-2 text-sm font-medium disabled:opacity-60"
          >
            {mutation.isPending ? 'Scheduling' : 'Build the plan'}
          </button>
        </div>
        {atTaskLimit ? <p className="text-muted text-sm">You can add up to 12 tasks.</p> : null}
        <p className="text-muted text-sm">
          Checked blocks stay marked until you reload this page. The schedule is calculated on the
          server and is not stored.
        </p>
      </form>

      <section aria-live="polite" className="space-y-4">
        {alertMessage ? (
          <p role="alert" className="bg-danger/10 text-danger rounded-2xl px-4 py-3 text-sm">
            {alertMessage}
          </p>
        ) : null}
        {plan ? (
          <>
            <p className="bg-paper rounded-2xl px-4 py-3 text-sm leading-6">{plan.rationale}</p>
            <ol className="space-y-3">
              {plan.blocks.map((block) => (
                <li
                  key={`${block.kind}-${block.startMinute}-${block.title}`}
                  className="border-line bg-card rounded-2xl border p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-muted text-xs tracking-wide">
                        {formatMinute(block.startMinute)} · {block.durationMinutes} min
                        {block.priority ? ` · ${block.priority}` : ''}
                      </p>
                      <h2 className="mt-1 font-semibold">{block.title}</h2>
                    </div>
                    {block.kind === 'task' && block.id ? (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={Boolean(completion[block.id])}
                          onChange={(event) => setTaskDone(block.id ?? '', event.target.checked)}
                        />
                        Done
                      </label>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
            {plan.deferred.length > 0 ? (
              <div>
                <h2 className="text-sm font-semibold">Not scheduled</h2>
                <ul className="text-muted mt-2 space-y-1 text-sm">
                  {plan.deferred.map((task) => (
                    <li key={`${task.id}-${task.unscheduledMinutes}`}>
                      {task.title}: {task.unscheduledMinutes} minutes left out ({task.priority})
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : (
          <p className="border-line text-muted rounded-2xl border border-dashed px-4 py-8 text-sm">
            The schedule appears here after you build a plan. High-priority work is placed first.
          </p>
        )}
      </section>
    </div>
  );

  function updateTask(index: number, patch: Partial<FocusDraftTask>) {
    setTasks((current) =>
      current.map((task, taskIndex) => (taskIndex === index ? { ...task, ...patch } : task)),
    );
  }

  function removeTask(id: string) {
    if (isDefaultFocusTask(id)) {
      return;
    }

    setTasks((current) => current.filter((task) => task.id !== id));
    setCompletion((current) => {
      if (!current[id]) {
        return current;
      }

      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function setTaskDone(id: string, checked: boolean) {
    if (!id) {
      return;
    }

    setCompletion((current) => ({ ...current, [id]: checked }));
  }
}

function formatMinute(minute: number) {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
}
