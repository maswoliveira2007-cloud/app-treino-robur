import { getPrescription, type SetEntry, type WorkoutId } from '../domain.ts';
import { type RoburState, workoutKey } from '../storage.ts';
import type { RemoteTrainingSnapshot, SetLogRow, TrainingCycleRow, WorkoutSessionRow } from './types.ts';

function parseWorkoutKey(key: string): { week: number; workoutId: WorkoutId } | null {
  const match = /^(\d+)-([ABCD])$/.exec(key);
  return match ? { week: Number(match[1]), workoutId: match[2] as WorkoutId } : null;
}

export function stateToRows(userId: string, state: RoburState): RemoteTrainingSnapshot {
  const cycle: TrainingCycleRow = {
    id: state.cycleId, user_id: userId, program_version: 1, current_week: state.currentWeek,
    config: {}, created_at: state.createdAt, updated_at: state.updatedAt,
  };
  const sessions: WorkoutSessionRow[] = [];
  const sets: SetLogRow[] = [];
  for (const [key, workout] of Object.entries(state.workouts)) {
    const parsed = parseWorkoutKey(key);
    if (!parsed) continue;
    sessions.push({
      id: workout.id, user_id: userId, cycle_id: state.cycleId, week: parsed.week,
      workout_id: parsed.workoutId, phase: getPrescription(parsed.week, true).phase,
      completed_at: workout.completedAt ?? null, created_at: workout.updatedAt, updated_at: workout.updatedAt,
    });
    for (const [exerciseId, exercise] of Object.entries(workout.exercises)) {
      exercise.sets.forEach((set, index) => {
        if (!set.id || !set.updatedAt) return;
        sets.push({
          id: set.id, user_id: userId, session_id: workout.id, exercise_id: exerciseId,
          set_number: index + 1, load: set.load, reps: set.reps, completed: set.completed, updated_at: set.updatedAt,
        });
      });
    }
  }
  return { cycle, sessions, sets };
}

function toSet(row: SetLogRow): SetEntry {
  return { id: row.id, load: row.load, reps: row.reps, completed: row.completed, updatedAt: row.updated_at };
}

export function rowsToState(snapshot: RemoteTrainingSnapshot, fallback: RoburState): RoburState {
  const cycle = snapshot.cycle;
  const next: RoburState = {
    ...fallback,
    ...(cycle ? { cycleId: cycle.id } : {}),
    ...(cycle && cycle.updated_at >= fallback.updatedAt ? {
      currentWeek: cycle.current_week, createdAt: cycle.created_at, updatedAt: cycle.updated_at,
    } : {}),
    workouts: { ...fallback.workouts },
  };
  for (const session of snapshot.sessions) {
    const key = workoutKey(session.week, session.workout_id);
    const local = next.workouts[key];
    if (!local || session.updated_at >= local.updatedAt) {
      next.workouts[key] = {
        id: session.id, updatedAt: session.updated_at,
        ...(session.completed_at ? { completedAt: session.completed_at } : {}),
        exercises: local?.exercises ?? {},
      };
    } else {
      next.workouts[key] = { ...local, id: session.id };
    }
  }
  const keys = new Map(snapshot.sessions.map(session => [session.id, workoutKey(session.week, session.workout_id)]));
  for (const row of snapshot.sets) {
    const key = keys.get(row.session_id);
    if (!key) continue;
    const workout = next.workouts[key];
    if (!workout) continue;
    const exercise = workout.exercises[row.exercise_id] ?? { sets: [] };
    const index = row.set_number - 1;
    const local = exercise.sets[index];
    if (!local?.updatedAt || row.updated_at >= local.updatedAt) {
      const updatedSets = [...exercise.sets];
      updatedSets[index] = toSet(row);
      workout.exercises = { ...workout.exercises, [row.exercise_id]: { ...exercise, sets: updatedSets } };
    }
  }
  return next;
}
