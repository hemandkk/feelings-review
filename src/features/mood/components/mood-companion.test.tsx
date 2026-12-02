// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MoodCompanion } from '@/features/mood/components/mood-companion';

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Mood companion UI', () => {
  it('shows a loading state, then exactly three suggestions', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await gate;
        return Response.json({
          persisted: false,
          suggestions: [
            { id: 'a', title: 'First step', detail: 'One', action: 'Do one' },
            { id: 'b', title: 'Second step', detail: 'Two', action: 'Do two' },
            { id: 'c', title: 'Third step', detail: 'Three', action: 'Do three' },
          ],
        });
      }),
    );

    const user = userEvent.setup();
    renderWithQuery(<MoodCompanion />);
    await user.type(screen.getByLabelText(/how is the work feeling/i), 'I am exhausted');
    await user.click(screen.getByRole('button', { name: /get three suggestions/i }));

    expect(await screen.findByText('Loading suggestions')).toBeInTheDocument();
    release?.();

    expect(await screen.findByRole('heading', { name: 'First step' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Second step' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Third step' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('shows an error and retries with the current message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as { message: string };

        if (body.message.includes('simulate-error')) {
          return Response.json(
            {
              message: 'The mood companion could not prepare suggestions. Try again.',
              code: 'mood_unavailable',
            },
            { status: 503 },
          );
        }

        return Response.json({
          persisted: false,
          suggestions: [
            { id: 'a', title: 'Reproduce it', detail: 'Smaller', action: 'One input' },
            { id: 'b', title: 'Explain it', detail: 'Aloud', action: 'Walk through' },
            { id: 'c', title: 'Switch tasks', detail: 'Timer', action: '25 minutes' },
          ],
        });
      }),
    );

    const user = userEvent.setup();
    renderWithQuery(<MoodCompanion />);
    await user.click(screen.getByRole('button', { name: /preview error state/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not answer/i);
  });

  it('retries the last submitted message after a real HTTP error', async () => {
    const bodies: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as { message: string };
        bodies.push(body.message);

        if (bodies.length === 1) {
          return Response.json(
            {
              message: 'The mood companion could not prepare suggestions.',
              code: 'mood_unavailable',
            },
            { status: 503 },
          );
        }

        return Response.json({
          persisted: false,
          suggestions: [
            { id: 'a', title: 'Reproduce it', detail: 'Smaller', action: 'One input' },
            { id: 'b', title: 'Explain it', detail: 'Aloud', action: 'Walk through' },
            { id: 'c', title: 'Switch tasks', detail: 'Timer', action: '25 minutes' },
          ],
        });
      }),
    );

    const user = userEvent.setup();
    renderWithQuery(<MoodCompanion />);
    await user.type(screen.getByLabelText(/how is the work feeling/i), 'I am stuck on a bug');
    await user.click(screen.getByRole('button', { name: /get three suggestions/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/how is the work feeling/i));
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Reproduce it' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(bodies).toEqual(['I am stuck on a bug', 'I am stuck on a bug']);
  });
});
