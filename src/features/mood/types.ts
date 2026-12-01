export const MOOD_ERROR_TOKEN = '[[simulate-error]]';

export type MoodSuggestion = {
  id: string;
  title: string;
  detail: string;
  action: string;
};

export type MoodCategory = 'fatigue' | 'stress' | 'blocked' | 'focus' | 'general';
