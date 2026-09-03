import type { SupabaseClient } from '@supabase/supabase-js';

import type { RemoteTrainingSnapshot, SetLogRow, SyncOperation, TrainingCycleRow, WorkoutSessionRow } from './types.ts';

export interface LastPerformanceSet { load: number; reps: number; setNumber: number }
export interface LastPerformance {
  sessionId: string;
  completedAt: string;
  week: number;
  sets: LastPerformanceSet[];
}

const procedureByKind = {
  cycle: 'upsert_cycle_if_newer',
  session: 'upsert_session_if_newer',
  set: 'upsert_set_if_newer',
} as const;

function throwOnError(error: { message?: string } | null): void {
  if (error) throw new Error(error.message ?? 'Falha ao sincronizar com o Supabase.');
}

export function createTrainingRepository(client: SupabaseClient) {
  return {
    async pushOperation(operation: SyncOperation): Promise<void> {
      const { error } = await client.rpc(procedureByKind[operation.kind], { payload: operation.payload });
      throwOnError(error);
    },

    async pullTraining(userId: string): Promise<RemoteTrainingSnapshot> {
      const cycleResult = await client.from('training_cycles').select('*')
        .eq('user_id', userId).eq('program_version', 1).maybeSingle();
      throwOnError(cycleResult.error);
      const cycle = cycleResult.data as unknown as TrainingCycleRow | null;
      if (!cycle) return { cycle: null, sessions: [], sets: [] };

      const sessionResult = await client.from('workout_sessions').select('*')
        .eq('user_id', userId).eq('cycle_id', cycle.id);
      throwOnError(sessionResult.error);
      const sessions = (sessionResult.data ?? []) as unknown as WorkoutSessionRow[];
      if (!sessions.length) return { cycle, sessions, sets: [] };

      const setResult = await client.from('set_logs').select('*')
        .eq('user_id', userId).in('session_id', sessions.map(session => session.id));
      throwOnError(setResult.error);
      return { cycle, sessions, sets: (setResult.data ?? []) as unknown as SetLogRow[] };
    },

    async getLastPerformance(userId: string, exerciseId: string, beforeWeek: number): Promise<LastPerformance | null> {
      const result = await client.from('set_logs')
        .select('id,load,reps,set_number,workout_sessions!inner(id,completed_at,week)')
        .eq('user_id', userId)
        .eq('exercise_id', exerciseId)
        .eq('completed', true)
        .lt('workout_sessions.week', beforeWeek)
        .not('workout_sessions.completed_at', 'is', null)
        .order('completed_at', { referencedTable: 'workout_sessions', ascending: false })
        .order('set_number', { ascending: true });
      throwOnError(result.error);

      type JoinedRow = {
        load: number | null; reps: number | null; set_number: number;
        workout_sessions: { id: string; completed_at: string | null; week: number } | Array<{ id: string; completed_at: string | null; week: number }>;
      };
      const rows = (result.data ?? []) as unknown as JoinedRow[];
      const firstSession = rows.length
        ? (Array.isArray(rows[0].workout_sessions) ? rows[0].workout_sessions[0] : rows[0].workout_sessions)
        : null;
      if (!firstSession?.completed_at) return null;
      return {
        sessionId: firstSession.id,
        completedAt: firstSession.completed_at,
        week: firstSession.week,
        sets: rows.flatMap(row => {
          const session = Array.isArray(row.workout_sessions) ? row.workout_sessions[0] : row.workout_sessions;
          return session?.id === firstSession.id && row.load !== null && row.reps !== null
            ? [{ load: row.load, reps: row.reps, setNumber: row.set_number }]
            : [];
        }),
      };
    },
  };
}
