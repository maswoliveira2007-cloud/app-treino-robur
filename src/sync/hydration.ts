import type { RoburState } from '../storage.ts';
import { rowsToState, stateToRows } from './mapping.ts';
import type { RemoteTrainingSnapshot, SyncOperation } from './types.ts';

export function stateToOperations(userId: string, state: RoburState): SyncOperation[] {
  const rows = stateToRows(userId, state);
  const cycle: SyncOperation = {
    key: `cycle:${userId}:1`, kind: 'cycle', payload: rows.cycle as unknown as Record<string, unknown>,
    updatedAt: state.updatedAt, attempts: 0,
  };
  const sessions = rows.sessions.map(row => ({
    key: `session:${userId}:${row.week}:${row.workout_id}`, kind: 'session' as const,
    payload: row as unknown as Record<string, unknown>, updatedAt: row.updated_at, attempts: 0,
  }));
  const sets = rows.sets.map(row => ({
    key: `set:${row.session_id}:${row.exercise_id}:${row.set_number}`, kind: 'set' as const,
    payload: row as unknown as Record<string, unknown>, updatedAt: row.updated_at, attempts: 0,
  }));
  return [cycle, ...sessions, ...sets];
}

function hasMeaningfulLocalTraining(state: RoburState): boolean {
  return state.currentWeek !== 1 || Object.keys(state.workouts).length > 0;
}

export function hydrateTrainingState(
  userId: string,
  snapshot: RemoteTrainingSnapshot,
  local: RoburState,
): RoburState {
  const mustUploadLocal = local.pending.length > 0
    || (!local.migrationOwner && hasMeaningfulLocalTraining(local))
    || (!snapshot.cycle && hasMeaningfulLocalTraining(local));
  const fallback = !mustUploadLocal && snapshot.cycle
    ? { ...local, workouts: {}, updatedAt: '' }
    : local;
  const merged = rowsToState(snapshot, { ...fallback, migrationOwner: userId });
  if (!mustUploadLocal) return { ...merged, migrationOwner: userId };
  const clean = { ...merged, pending: [], migrationOwner: userId };
  return { ...clean, pending: stateToOperations(userId, clean) };
}
