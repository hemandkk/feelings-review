// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FocusPlanner } from '@/features/focus/components/focus-planner';

const STORAGE_KEY = 'devpulse.focus.completion';

function renderPlanner() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <FocusPlanner />
    </QueryClientProvider>,
  );
}

function planResponse(tasks: Array<{ id: string; title: string }>) {
  return {
    persisted: false,
    plan: {
      availableMinutes: 90,
      scheduledWorkMinutes: tasks.length * 25,
      breakMinutes: 0,
      rationale: `Scheduled ${tasks.length * 25} minutes of work and 0 minutes of resets.`,
      deferred: [],
      blocks: tasks.map((task, index) => ({
        kind: 'task' as const,
        id: task.id,
        title: task.title,
        priority: 'high' as const,
        startMinute: index * 25,
        durationMinutes: 25,
      })),
    },
  };
}

function installFetch() {
  const requests: unknown[] = [];

  vi.stubGlobal(
    'fetch',
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        tasks: Array<{ id: string; title: string }>;
      };
      requests.push(body);
      return Response.json(planResponse(body.tasks));
    }),
  );

  return requests;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Focus planner tasks', () => {
  it('lets you remove a task you added and leaves the starter tasks in place', async () => {
    const requests = installFetch();
    const user = userEvent.setup();
    renderPlanner();

    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Write the failing test')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Review the risky diff')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Update the handoff notes')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add task' }));
    await user.click(screen.getByRole('button', { name: 'Add task' }));

    const titles = screen.getAllByLabelText('Task title');
    await user.type(titles[3]!, 'Alpha');
    await user.type(titles[4]!, 'Beta');
    expect(screen.getByRole('button', { name: 'Remove Alpha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Beta' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Write the failing test' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Remove Alpha' }));

    expect(screen.queryByDisplayValue('Alpha')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Beta')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Task title')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Build the plan' }));

    const body = requests[0] as { tasks: Array<{ title: string }> };
    expect(body.tasks.map((item) => item.title)).toEqual([
      'Write the failing test',
      'Review the risky diff',
      'Update the handoff notes',
      'Beta',
    ]);
  });

  it('omits a blank added task and stops at 12 tasks', async () => {
    const requests = installFetch();
    const user = userEvent.setup();
    renderPlanner();

    await user.click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByRole('button', { name: 'Remove new task' })).toBeInTheDocument();

    for (let count = screen.getAllByLabelText('Task title').length; count < 12; count += 1) {
      await user.click(screen.getByRole('button', { name: 'Add task' }));
    }

    expect(screen.getAllByLabelText('Task title')).toHaveLength(12);
    expect(screen.getByRole('button', { name: 'Add task' })).toBeDisabled();
    expect(screen.getByText('You can add up to 12 tasks.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Build the plan' }));

    const body = requests[0] as { tasks: Array<{ title: string }> };
    expect(body.tasks).toHaveLength(3);
    expect(body.tasks.map((item) => item.title)).not.toContain('');
  });

  it('shows validation errors and does not call the server', async () => {
    const requests = installFetch();
    const user = userEvent.setup();
    renderPlanner();

    const available = screen.getByLabelText('Available minutes');
    await user.clear(available);
    await user.type(available, '10');
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    expect(
      await screen.findByText('Available time must be between 15 and 480 minutes.'),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(0);

    await user.clear(available);
    await user.type(available, '90');
    const estimates = screen.getAllByLabelText('Estimate in minutes');
    await user.clear(estimates[0]!);
    await user.type(estimates[0]!, '3');
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    expect(
      await screen.findByText('Each estimate must be between 5 and 240 minutes.'),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(0);

    await user.clear(estimates[0]!);
    await user.type(estimates[0]!, '25');
    for (const title of screen.getAllByLabelText('Task title')) {
      await user.clear(title);
    }
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    expect(await screen.findByText('Add at least one task with a title.')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
    expect(
      screen.getByText(/The schedule appears here after you build a plan/i),
    ).toBeInTheDocument();
  });
});

describe('Focus planner completion', () => {
  it('keeps a checkbox for the current page and clears it after a reload', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ 'task-tests': true }));
    installFetch();
    const user = userEvent.setup();
    const first = renderPlanner();

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/until you reload this page/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    const done = screen.getAllByRole('checkbox', { name: 'Done' })[0]!;
    await user.click(done);
    expect(done).toBeChecked();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    expect(screen.getAllByRole('checkbox', { name: 'Done' })[0]).toBeChecked();

    first.unmount();
    renderPlanner();
    expect(
      screen.getByText(/The schedule appears here after you build a plan/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));
    expect(screen.getAllByRole('checkbox', { name: 'Done' })[0]).not.toBeChecked();
  });

  it('drops completion for a task that was removed before the plan is rebuilt', async () => {
    const requests = installFetch();
    const user = userEvent.setup();
    renderPlanner();

    await user.click(screen.getByRole('button', { name: 'Add task' }));
    const titles = screen.getAllByLabelText('Task title');
    await user.type(titles[3]!, 'Extra');
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));

    const extra = requests[0] as { tasks: Array<{ id: string; title: string }> };
    const extraId = extra.tasks.find((item) => item.title === 'Extra')?.id;
    const row = screen.getByRole('heading', { name: 'Extra' }).closest('li');
    expect(row).not.toBeNull();
    await user.click(within(row as HTMLElement).getByRole('checkbox', { name: 'Done' }));
    expect(within(row as HTMLElement).getByRole('checkbox', { name: 'Done' })).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Remove Extra' }));
    await user.click(screen.getByRole('button', { name: 'Add task' }));
    const added = screen.getAllByLabelText('Task title').at(-1)!;
    await user.type(added, 'Extra');
    await user.click(screen.getByRole('button', { name: 'Build the plan' }));

    const rebuilt = requests[1] as { tasks: Array<{ id: string; title: string }> };
    const rebuiltId = rebuilt.tasks.find((item) => item.title === 'Extra')?.id;
    expect(rebuiltId).not.toBe(extraId);
    const rebuiltRow = screen.getByRole('heading', { name: 'Extra' }).closest('li');
    expect(
      within(rebuiltRow as HTMLElement).getByRole('checkbox', { name: 'Done' }),
    ).not.toBeChecked();
  });
});
