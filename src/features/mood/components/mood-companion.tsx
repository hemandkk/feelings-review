'use client';

import { useState } from 'react';

import { APP_CONFIG } from '@/config/app.config';
import { useMoodSuggestions } from '@/features/mood/hooks/use-mood-suggestions';
import { MOOD_ERROR_TOKEN } from '@/features/mood/types';
import { ApiError } from '@/lib/api/browser';

export function MoodCompanion() {
  const [message, setMessage] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');
  const mutation = useMoodSuggestions();
  const suggestions = mutation.data?.suggestions ?? [];

  async function submit(nextMessage: string) {
    setSubmittedMessage(nextMessage);
    await mutation.mutateAsync(nextMessage);
  }

  return (
    <section className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(message).catch(() => undefined);
        }}
      >
        <label htmlFor="mood-message" className="block text-sm font-medium">
          How is the work feeling right now?
        </label>
        <textarea
          id="mood-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={APP_CONFIG.limits.moodMessageLength}
          rows={4}
          required
          className="border-line bg-card w-full rounded-2xl border px-3 py-3"
          placeholder="I am stuck on a flaky test and the afternoon is getting long."
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted text-sm">
            {message.length}/{APP_CONFIG.limits.moodMessageLength}. Suggestions are not saved.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="border-line rounded-full border px-4 py-2 text-sm"
              onClick={() => {
                setMessage(`Please ${MOOD_ERROR_TOKEN} for the demo`);
                void submit(`Please ${MOOD_ERROR_TOKEN} for the demo`).catch(() => undefined);
              }}
            >
              Preview error state
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || message.trim().length === 0}
              className="bg-accent text-accent-ink rounded-full px-4 py-2 text-sm font-medium disabled:opacity-60"
            >
              {mutation.isPending ? 'Preparing suggestions' : 'Get three suggestions'}
            </button>
          </div>
        </div>
      </form>

      {mutation.isPending ? (
        <div aria-live="polite" className="grid gap-3 md:grid-cols-3">
          <p className="sr-only">Loading suggestions</p>
          {['one', 'two', 'three'].map((slot) => (
            <div key={slot} className="bg-line h-40 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : null}

      {mutation.isError ? (
        <div role="alert" className="border-danger/30 bg-danger/10 rounded-2xl border p-4">
          <p className="font-medium">The companion could not answer.</p>
          <p className="mt-1 text-sm">
            {mutation.error instanceof ApiError
              ? mutation.error.message
              : 'Something went wrong. Try again.'}
          </p>
          <button
            type="button"
            className="bg-ink text-paper mt-3 rounded-full px-4 py-2 text-sm"
            onClick={() => {
              void submit(submittedMessage || message).catch(() => undefined);
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      {suggestions.length > 0 && !mutation.isPending ? (
        <div className="grid gap-3 md:grid-cols-3">
          {suggestions.map((suggestion, index) => (
            <article key={suggestion.id} className="border-line bg-card rounded-2xl border p-4">
              <p className="text-muted text-xs font-medium tracking-wide">Suggestion {index + 1}</p>
              <h2 className="mt-2 text-lg font-semibold">{suggestion.title}</h2>
              <p className="text-muted mt-2 text-sm leading-6">{suggestion.detail}</p>
              <p className="mt-3 text-sm font-medium">{suggestion.action}</p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
