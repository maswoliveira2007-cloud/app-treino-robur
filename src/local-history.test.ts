import assert from 'node:assert/strict';
import test from 'node:test';

import { getLocalLastPerformance } from './local-history.ts';
import { createInitialState, type RoburState } from './storage.ts';

const completedAt = (week: number) => `2026-09-${String(week).padStart(2, '0')}T10:00:00.000Z`;

function stateWithHistory(): RoburState {
  const initial = createInitialState('2026-09-03T10:00:00.000Z', () => 'cycle-local');
  return {
    ...initial,
    currentWeek: 3,
    workouts: {
      '1-A': {
        id: 'session-1', updatedAt: completedAt(1), completedAt: completedAt(1),
        exercises: {
          'barra-fixa': { sets: [
            { id: 'set-1', load: 45, reps: 10, completed: true, updatedAt: completedAt(1) },
          ] },
        },
      },
      '2-A': {
        id: 'session-2', updatedAt: completedAt(2), completedAt: completedAt(2),
        exercises: {
          'barra-fixa': { sets: [
            { id: 'set-2', load: 50, reps: 10, completed: true, updatedAt: completedAt(2) },
            { id: 'set-3', load: 50, reps: 9, completed: true, updatedAt: completedAt(2) },
            { id: 'set-4', load: null, reps: 8, completed: true, updatedAt: completedAt(2) },
          ] },
        },
      },
    },
  };
}

test('retorna as séries válidas da semana concluída mais recente', () => {
  const result = getLocalLastPerformance(stateWithHistory(), 'barra-fixa', 3);
  assert.equal(result?.sessionId, 'session-2');
  assert.equal(result?.completedAt, completedAt(2));
  assert.equal(result?.week, 2);
  assert.deepEqual(result?.sets, [
    { load: 50, reps: 10, setNumber: 1 },
    { load: 50, reps: 9, setNumber: 2 },
  ]);
});

test('ignora treino não concluído e a semana atual', () => {
  const state = stateWithHistory();
  state.workouts['1-A'] = { ...state.workouts['1-A'], completedAt: undefined };
  assert.equal(getLocalLastPerformance(state, 'barra-fixa', 2), null);
});

test('retorna nulo quando não há séries completas com carga e repetições', () => {
  const state = stateWithHistory();
  state.workouts['2-A'].exercises['barra-fixa'].sets = [
    { id: 'set-empty', load: 50, reps: null, completed: true, updatedAt: completedAt(2) },
  ];
  state.workouts['1-A'].completedAt = undefined;
  assert.equal(getLocalLastPerformance(state, 'barra-fixa', 3), null);
});
