export type Priority = 'high' | 'medium' | 'low';

export type FocusTaskInput = {
  id: string;
  title: string;
  priority: Priority;
  estimateMinutes: number;
};

export type FocusBlock = {
  kind: 'task' | 'break';
  id?: string;
  title: string;
  priority?: Priority;
  startMinute: number;
  durationMinutes: number;
};

export type DeferredTask = {
  id: string;
  title: string;
  priority: Priority;
  unscheduledMinutes: number;
};

export type FocusPlan = {
  availableMinutes: number;
  scheduledWorkMinutes: number;
  breakMinutes: number;
  blocks: FocusBlock[];
  deferred: DeferredTask[];
  rationale: string;
};
