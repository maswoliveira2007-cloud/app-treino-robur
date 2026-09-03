import type { SetEntry, WorkoutId } from './domain.ts';

export interface ExerciseLog {
  sets: SetEntry[];
  completedAt?: string;
}

export interface WorkoutLog {
  exercises: Record<string, ExerciseLog>;
  completedAt?: string;
}

export interface RoburState {
  version: 2;
  currentWeek: number;
  workouts: Record<string, WorkoutLog>;
}

export const STORAGE_KEY = 'robur:v2:training';
export const THEME_KEY = 'robur:theme';

export function createInitialState(): RoburState {
  return { version: 2, currentWeek: 1, workouts: {} };
}

export function parseStoredState(raw: string | null): RoburState {
  if (!raw) return createInitialState();
  try {
    const value = JSON.parse(raw) as Partial<RoburState>;
    if (value.version !== 2 || typeof value.currentWeek !== 'number' || !value.workouts) {
      return createInitialState();
    }
    return value as RoburState;
  } catch {
    return createInitialState();
  }
}

export function workoutKey(week: number, workoutId: WorkoutId): string {
  return `${week}-${workoutId}`;
}

export function loadTrainingState(): RoburState {
  if (typeof localStorage === 'undefined') return createInitialState();
  return parseStoredState(localStorage.getItem(STORAGE_KEY));
}

export function saveTrainingState(state: RoburState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
