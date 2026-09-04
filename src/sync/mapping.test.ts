import assert from 'node:assert/strict';
import test from 'node:test';

import { createInitialState, type RoburState } from '../storage.ts';
import { rowsToState, stateToRows } from './mapping.ts';

const now = '2026-09-03T10:00:00.000Z';

function completedState(): RoburState {
  return {
    ...createInitialState(now, () => 'cycle-1'),
    workouts: {
      '1-A': {
        id: 'session-1',
        updatedAt: now,
        completedAt: now,
        exercises: {
          'barra-fixa': {
            sets: [{ id: 'set-1', load: 20, reps: 8, completed: true, updatedAt: now }],
          },
        },
      },
    },
  };
}

test('converte estado em linhas determinísticas e faz round trip', () => {
  const state = completedState();
  const rows = stateToRows('user-1', state);
  assert.equal(rows.sessions[0].workout_id, 'A');
  assert.equal(rows.sessions[0].id, 'session-1');
  assert.equal(rows.sets[0].set_number, 1);
  assert.equal(rows.sets[0].id, 'set-1');

  const restored = rowsToState(rows, createInitialState(now, () => 'fallback-cycle'));
  assert.equal(restored.workouts['1-A'].exercises['barra-fixa'].sets[0].load, 20);
});

test('mantém edição local quando ela é mais nova que a linha remota', () => {
  const local = completedState();
  local.workouts['1-A'].exercises['barra-fixa'].sets[0] = {
    id: 'set-1', load: 25, reps: 7, completed: true, updatedAt: '2026-09-03T12:00:00.000Z',
  };
  const remote = stateToRows('user-1', completedState());
  const merged = rowsToState(remote, local);
  assert.equal(merged.workouts['1-A'].exercises['barra-fixa'].sets[0].load, 25);
});

test('adota as identidades remotas mesmo quando o conteúdo local é mais novo', () => {
  const local = completedState();
  local.cycleId = 'cycle-created-on-second-device';
  local.updatedAt = '2026-09-03T12:00:00.000Z';
  local.workouts['1-A'].id = 'session-created-on-second-device';
  local.workouts['1-A'].updatedAt = '2026-09-03T12:00:00.000Z';
  local.workouts['1-A'].exercises['barra-fixa'].sets[0] = {
    id: 'local-set', load: 25, reps: 7, completed: true, updatedAt: '2026-09-03T12:00:00.000Z',
  };

  const remote = stateToRows('user-1', completedState());
  const merged = rowsToState(remote, local);

  assert.equal(merged.cycleId, 'cycle-1');
  assert.equal(merged.workouts['1-A'].id, 'session-1');
  assert.equal(merged.workouts['1-A'].exercises['barra-fixa'].sets[0].load, 25);
});
