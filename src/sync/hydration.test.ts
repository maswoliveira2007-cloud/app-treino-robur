import assert from 'node:assert/strict';
import test from 'node:test';

import { createInitialState, type RoburState } from '../storage.ts';
import { hydrateTrainingState } from './hydration.ts';
import { stateToRows } from './mapping.ts';

const old = '2026-09-03T10:00:00.000Z';
const recent = '2026-09-03T12:00:00.000Z';

function legacyTraining(): RoburState {
  return {
    ...createInitialState(recent, () => 'local-cycle'),
    currentWeek: 3,
    workouts: {
      '3-A': {
        id: 'local-session', updatedAt: recent,
        exercises: { 'barra-fixa': { sets: [{ id: 'local-set', load: 30, reps: 8, completed: true, updatedAt: recent }] } },
      },
    },
  };
}

test('coloca histórico migrado na fila mesmo sem nova edição', () => {
  const hydrated = hydrateTrainingState('user-1', { cycle: null, sessions: [], sets: [] }, legacyTraining());
  assert.equal(hydrated.migrationOwner, 'user-1');
  assert.ok(hydrated.pending.some(item => item.kind === 'cycle'));
  assert.ok(hydrated.pending.some(item => item.kind === 'session'));
  assert.ok(hydrated.pending.some(item => item.kind === 'set'));
});

test('preserva histórico migrado quando o usuário já possui ciclo remoto', () => {
  const remote = {
    ...createInitialState(old, () => 'remote-cycle'),
    workouts: {},
  };
  const hydrated = hydrateTrainingState('user-1', stateToRows('user-1', remote), legacyTraining());
  assert.equal(hydrated.currentWeek, 3);
  assert.equal(hydrated.cycleId, 'remote-cycle');
  assert.equal(hydrated.workouts['3-A'].exercises['barra-fixa'].sets[0].load, 30);
  assert.ok(hydrated.pending.some(item => item.kind === 'session'));
});

test('remapeia operações locais para o ciclo e a sessão que já existem no servidor', () => {
  const remoteState = {
    ...createInitialState(old, () => 'remote-cycle'),
    workouts: {
      '3-A': { id: 'remote-session', updatedAt: old, exercises: {} },
    },
  };
  const snapshot = stateToRows('user-1', remoteState);
  const local = legacyTraining();
  local.pending = [{ key: 'cycle:user-1:1', kind: 'cycle', payload: {}, updatedAt: recent, attempts: 0 }];

  const hydrated = hydrateTrainingState('user-1', snapshot, local);
  const session = hydrated.pending.find(item => item.kind === 'session');
  const set = hydrated.pending.find(item => item.kind === 'set');
  assert.equal(hydrated.cycleId, 'remote-cycle');
  assert.equal(hydrated.workouts['3-A'].id, 'remote-session');
  assert.equal(session?.payload.cycle_id, 'remote-cycle');
  assert.equal(set?.payload.session_id, 'remote-session');
});

test('um aparelho novo adota integralmente o treino remoto', () => {
  const remoteState = {
    ...createInitialState(old, () => 'remote-cycle'),
    currentWeek: 5,
    workouts: {
      '5-B': { id: 'remote-session', updatedAt: old, exercises: {} },
    },
  };
  const freshLocal = createInitialState(recent, () => 'fresh-local-cycle');

  const hydrated = hydrateTrainingState('user-1', stateToRows('user-1', remoteState), freshLocal);

  assert.equal(hydrated.cycleId, 'remote-cycle');
  assert.equal(hydrated.currentWeek, 5);
  assert.equal(hydrated.workouts['5-B'].id, 'remote-session');
  assert.deepEqual(hydrated.pending, []);
});
