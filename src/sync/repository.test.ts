import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createTrainingRepository } from './repository.ts';
import type { SyncOperation } from './types.ts';

test('envia uma série pela função condicional com a mesma identidade', async () => {
  const calls: Array<{ name: string; args: unknown }> = [];
  const client = { rpc: async (name: string, args: unknown) => { calls.push({ name, args }); return { error: null }; } };
  const operation: SyncOperation = {
    key: 'set:u:1:A:barra-fixa:1', kind: 'set', attempts: 0,
    updatedAt: '2026-09-03T10:00:00.000Z', payload: { id: 'set-1', load: 20 },
  };
  const repository = createTrainingRepository(client as unknown as SupabaseClient);
  await repository.pushOperation(operation);
  await repository.pushOperation(operation);
  assert.deepEqual(calls, [
    { name: 'upsert_set_if_newer', args: { payload: operation.payload } },
    { name: 'upsert_set_if_newer', args: { payload: operation.payload } },
  ]);
});

test('retorna as séries da sessão concluída mais recente', async () => {
  const filters: string[] = [];
  const rows = [
    { id: 'set-1', load: 50, reps: 10, set_number: 1, workout_sessions: { id: 'session-1', completed_at: '2026-09-02T10:00:00Z', week: 2 } },
    { id: 'set-2', load: 50, reps: 9, set_number: 2, workout_sessions: { id: 'session-1', completed_at: '2026-09-02T10:00:00Z', week: 2 } },
    { id: 'set-3', load: 45, reps: 10, set_number: 1, workout_sessions: { id: 'session-0', completed_at: '2026-08-28T10:00:00Z', week: 1 } },
  ];
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'lt', 'not', 'order']) {
    query[method] = (...args: unknown[]) => { filters.push(`${method}:${String(args[0])}`); return query; };
  }
  query.then = (resolve: (value: unknown) => void) => resolve({ data: rows, error: null });
  const client = { from: () => query };
  const result = await createTrainingRepository(client as unknown as SupabaseClient)
    .getLastPerformance('user-1', 'barra-fixa', 3);
  assert.equal(result?.completedAt, '2026-09-02T10:00:00Z');
  assert.deepEqual(result?.sets.map(set => set.load), [50, 50]);
  assert.ok(filters.includes('eq:completed'));
  assert.ok(filters.includes('lt:workout_sessions.week'));
});
