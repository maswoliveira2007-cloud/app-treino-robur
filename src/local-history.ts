import { WORKOUTS } from './domain.ts';
import { workoutKey, type RoburState } from './storage.ts';

export interface LocalLastPerformanceSet {
  load: number;
  reps: number;
  setNumber: number;
}

export interface LocalLastPerformance {
  sessionId: string;
  completedAt: string;
  week: number;
  sets: LocalLastPerformanceSet[];
}

export function getLocalLastPerformance(
  state: RoburState,
  exerciseId: string,
  beforeWeek: number,
): LocalLastPerformance | null {
  for (let week = beforeWeek - 1; week >= 1; week -= 1) {
    for (const workout of WORKOUTS) {
      if (!workout.exercises.some(exercise => exercise.id === exerciseId)) continue;
      const session = state.workouts[workoutKey(week, workout.id)];
      if (!session?.completedAt) continue;

      const sets = (session.exercises[exerciseId]?.sets ?? []).flatMap((set, index) =>
        set.completed && set.load !== null && set.reps !== null
          ? [{ load: set.load, reps: set.reps, setNumber: index + 1 }]
          : [],
      );
      if (sets.length) {
        return { sessionId: session.id, completedAt: session.completedAt, week, sets };
      }
    }
  }
  return null;
}
