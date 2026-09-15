import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createInitialState, loadTrainingState, parseStoredState, saveTrainingState,
  STORAGE_KEY, storageKeyForUser,
} from './storage.ts';

const NOW = '2026-09-03T10:00:00.000Z';

const ids = (...values: string[]) => {
  let index = 0;
  return () => values[index++] ?? `id-${index}`;
};

function installStorage(entries: Array<[string, string]> = []) {
  const values = new Map(entries);
  const originalStorage = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() { return values.size; },
      getItem: (key: string) => values.get(key) ?? null,
      key: (index: number) => Array.from(values.keys())[index] ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    },
  });
  return {
    values,
    restore: () => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: originalStorage }),
  };
}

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

test('isola o cache local por usuário', () => {
  const storage = installStorage();
  try {
    const first = { ...createInitialState('2026-09-03T10:00:00.000Z', ids('cycle-a')), currentWeek: 4, migrationOwner: 'user-a' };
    const second = { ...createInitialState('2026-09-03T11:00:00.000Z', ids('cycle-b')), currentWeek: 2, migrationOwner: 'user-b' };
    assert.equal(saveTrainingState(first, 'user-a'), true);
    assert.equal(saveTrainingState(second, 'user-b'), true);
    assert.equal(loadTrainingState('user-a').currentWeek, 4);
    assert.equal(loadTrainingState('user-b').currentWeek, 2);
    assert.notEqual(storageKeyForUser('user-a'), storageKeyForUser('user-b'));
  } finally {
    storage.restore();
  }
});

test('migra o único cache autenticado sem apagar a origem', () => {
  const state = { ...createInitialState(NOW, ids('cycle-a')), currentWeek: 4 };
  const scopedKey = storageKeyForUser('user-a');
  const storage = installStorage([[scopedKey, JSON.stringify(state)]]);
  try {
    assert.equal(loadTrainingState().currentWeek, 4);
    assert.ok(storage.values.has(STORAGE_KEY));
    assert.ok(storage.values.has(scopedKey));
  } finally {
    storage.restore();
  }
});

test('não combina nem escolhe entre múltiplos caches autenticados', () => {
  const storage = installStorage([
    [storageKeyForUser('user-a'), JSON.stringify({ ...createInitialState(NOW, ids('cycle-a')), currentWeek: 4 })],
    [storageKeyForUser('user-b'), JSON.stringify({ ...createInitialState(NOW, ids('cycle-b')), currentWeek: 2 })],
  ]);
  try {
    assert.equal(loadTrainingState().currentWeek, 1);
    assert.equal(storage.values.has(STORAGE_KEY), false);
  } finally {
    storage.restore();
  }
});

test('prefere o estado local principal a caches autenticados', () => {
  const storage = installStorage([
    [STORAGE_KEY, JSON.stringify({ ...createInitialState(NOW, ids('cycle-device')), currentWeek: 6 })],
    [storageKeyForUser('user-a'), JSON.stringify({ ...createInitialState(NOW, ids('cycle-user')), currentWeek: 3 })],
  ]);
  try {
    assert.equal(loadTrainingState().currentWeek, 6);
  } finally {
    storage.restore();
  }
});
