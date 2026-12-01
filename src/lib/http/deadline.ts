import { AppError } from '@/lib/http/errors';

export function createDeadline(budgetMs: number) {
  const endsAt = Date.now() + budgetMs;

  return {
    remaining() {
      return Math.max(0, endsAt - Date.now());
    },
    signal(capMs: number) {
      const available = Math.min(capMs, this.remaining());

      if (available <= 250) {
        throw new AppError(
          'The request ran out of time before the external API call finished.',
          504,
          'deadline_exceeded',
        );
      }

      return AbortSignal.timeout(available);
    },
  };
}

export function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'TimeoutError' ||
      error.name === 'AbortError' ||
      error.name === 'APIUserAbortError')
  );
}
