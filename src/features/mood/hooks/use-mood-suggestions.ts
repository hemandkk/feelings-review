'use client';

import { useMutation } from '@tanstack/react-query';

import type { MoodSuggestion } from '@/features/mood/types';
import { postJson } from '@/lib/api/browser';

type MoodResponse = {
  suggestions: MoodSuggestion[];
  persisted: false;
};

export function useMoodSuggestions() {
  return useMutation({
    mutationFn: (message: string) => postJson<MoodResponse>('/api/mood/suggestions', { message }),
  });
}
