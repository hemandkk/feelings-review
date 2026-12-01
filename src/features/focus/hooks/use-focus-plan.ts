'use client';

import { useMutation } from '@tanstack/react-query';

import type { FocusPlan, FocusTaskInput } from '@/features/focus/types';
import { postJson } from '@/lib/api/browser';

type FocusResponse = {
  plan: FocusPlan;
  persisted: false;
};

export function useFocusPlan() {
  return useMutation({
    mutationFn: (input: { availableMinutes: number; tasks: FocusTaskInput[] }) =>
      postJson<FocusResponse>('/api/focus/plan', input),
  });
}
