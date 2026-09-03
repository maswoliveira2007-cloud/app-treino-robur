import type { Phase, WorkoutId } from '../domain.ts';

export interface SyncOperation {
  key: string;
  kind: 'cycle' | 'session' | 'set';
  payload: Record<string, unknown>;
  updatedAt: string;
  attempts: number;
}
export interface TrainingCycleRow {
  id: string; user_id: string; program_version: number; current_week: number;
  config: Record<string, unknown>; created_at: string; updated_at: string;
}
export interface WorkoutSessionRow {
  id: string; user_id: string; cycle_id: string; week: number; workout_id: WorkoutId;
  phase: Phase; completed_at: string | null; created_at: string; updated_at: string;
}
export interface SetLogRow {
  id: string; user_id: string; session_id: string; exercise_id: string; set_number: number;
  load: number | null; reps: number | null; completed: boolean; updated_at: string;
}
export interface RemoteTrainingSnapshot {
  cycle: TrainingCycleRow | null;
  sessions: WorkoutSessionRow[];
  sets: SetLogRow[];
}
