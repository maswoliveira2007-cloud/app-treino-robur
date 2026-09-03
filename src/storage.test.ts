import assert from 'node:assert/strict';
import test from 'node:test';

import { createInitialState, parseStoredState } from './storage.ts';

const ids = (...values: string[]) => {
  let index = 0;
  return () => values[index++] ?? `id-${index}`;
};

test('cria estado inicial versionado', () => {
  const state = createInitialState('2026-09-03T10:00:00.000Z', ids('cycle-1'));
  assert.equal(state.version, 3);
  assert.equal(state.cycleId, 'cycle-1');
  assert.equal(state.currentWeek, 1);
  assert.deepEqual(state.workouts, {});
  assert.deepEqual(state.pending, []);
});

test('isola JSON inválido e versões desconhecidas', () => {
  assert.equal(parseStoredState('{').version, 3);
  assert.equal(parseStoredState(JSON.stringify({ version: 99 })).version, 3);
});

test('migra cache v2 sem perder semana e treino', () => {
  const original = {
    version: 2,
    currentWeek: 3,
    workouts: {
      '3-A': {
        completedAt: '2026-09-03T10:00:00.000Z',
        exercises: { 'barra-fixa': { sets: [{ load: 20, reps: 8, completed: true }] } },
      },
    },
  };
  const state = parseStoredState(
    JSON.stringify(original),
    '2026-09-03T11:00:00.000Z',
    ids('cycle-1', 'session-1', 'set-1'),
  );
  assert.equal(state.version, 3);
  assert.equal(state.currentWeek, 3);
  assert.equal(state.cycleId, 'cycle-1');
  assert.equal(state.workouts['3-A'].id, 'session-1');
  assert.equal(state.workouts['3-A'].exercises['barra-fixa'].sets[0].id, 'set-1');
  assert.deepEqual(state.pending, []);
});
