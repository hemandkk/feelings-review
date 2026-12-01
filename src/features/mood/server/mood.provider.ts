import type { MoodCategory, MoodSuggestion } from '@/features/mood/types';

const CATALOG: Record<MoodCategory, readonly [MoodSuggestion, MoodSuggestion, MoodSuggestion]> = {
  fatigue: [
    {
      id: 'fatigue-stop',
      title: 'Step away for ten minutes',
      detail:
        'Fatigue makes defects look like progress. A short break restores judgment before the next change.',
      action: 'Leave the desk. No inbox, no extra tab.',
    },
    {
      id: 'fatigue-shrink',
      title: 'Shrink the next task',
      detail:
        'Tired review misses edge cases. Pick one failing check or one function and stop there.',
      action: 'Write the smallest next step on paper.',
    },
    {
      id: 'fatigue-handoff',
      title: 'Leave a handoff note',
      detail: 'Energy is low, so capture the current hypothesis before it fades.',
      action: 'Note what you tried and what you have not tried.',
    },
  ],
  stress: [
    {
      id: 'stress-breathe',
      title: 'Reset your pace',
      detail: 'Stress narrows attention. Slow the next edit so you can see the whole change.',
      action: 'Take six slow breaths, then reread the diff from the top.',
    },
    {
      id: 'stress-scope',
      title: 'Name the actual pressure',
      detail:
        'Separate the deadline from the technical problem. Only one of them belongs in this hour.',
      action: 'Write one sentence: what must be true by the end of this block.',
    },
    {
      id: 'stress-ask',
      title: 'Ask for a second pair of eyes',
      detail: 'A short walkthrough is cheaper than carrying the uncertainty alone.',
      action: 'Send the question, not a polished explanation.',
    },
  ],
  blocked: [
    {
      id: 'blocked-reproduce',
      title: 'Reproduce the smallest failure',
      detail: 'Being stuck usually means the problem is still too large to see.',
      action: 'Reduce it to one input that fails.',
    },
    {
      id: 'blocked-explain',
      title: 'Explain the code out loud',
      detail: 'A verbal walkthrough exposes the assumption you have been skipping.',
      action: 'Describe the function as if a teammate just joined.',
    },
    {
      id: 'blocked-swap',
      title: 'Change the kind of work',
      detail: 'If the bug is not moving, switch to a test, a log line, or a diagram for one block.',
      action: 'Set a 25 minute timer on that alternate approach.',
    },
  ],
  focus: [
    {
      id: 'focus-close',
      title: 'Close the extra surfaces',
      detail: 'Deep work needs a quiet window. Chat and unrelated tabs can wait.',
      action: 'Keep only the editor, the test runner, and this plan.',
    },
    {
      id: 'focus-one',
      title: 'Protect one outcome',
      detail: 'A focused block fails when it tries to finish the whole feature.',
      action: 'Choose one observable result for the next 25 minutes.',
    },
    {
      id: 'focus-park',
      title: 'Park new ideas',
      detail: 'Capture distractions without following them.',
      action: 'Add them to a later list and return to the current change.',
    },
  ],
  general: [
    {
      id: 'general-check',
      title: 'Check the body first',
      detail:
        'Water, posture, and a minute away from the screen change the quality of the next decision.',
      action: 'Stand up, drink water, then come back.',
    },
    {
      id: 'general-next',
      title: 'Define a visible finish line',
      detail: 'Mood lifts when the next step is concrete instead of open-ended.',
      action: 'Write the next commit in one line.',
    },
    {
      id: 'general-stop',
      title: 'Decide when this block ends',
      detail: 'An open-ended session drifts. An ending keeps the work humane.',
      action: 'Pick a stop time before you start again.',
    },
  ],
};

export function detectMoodCategory(message: string): MoodCategory {
  const text = message.toLowerCase();

  if (/(tired|exhaust|sleep|fatigue|drained)/.test(text)) {
    return 'fatigue';
  }

  if (/(stress|anxious|anxiety|overwhelm|pressure|worried)/.test(text)) {
    return 'stress';
  }

  if (/(stuck|blocked|bug|confused|lost|cannot|can't)/.test(text)) {
    return 'blocked';
  }

  if (/(focus|deep work|distract|flow)/.test(text)) {
    return 'focus';
  }

  return 'general';
}

export function buildMoodSuggestions(message: string): MoodSuggestion[] {
  const category = detectMoodCategory(message);
  return [...CATALOG[category]];
}
