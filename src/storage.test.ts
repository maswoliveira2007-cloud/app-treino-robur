import assert from 'node:assert/strict';
import test from 'node:test';

import { createInitialState, parseStoredState } from './storage.ts';

test('cria estado inicial versionado', () => {
  const state = createInitialState();
  assert.equal(state.version, 2);
  assert.equal(state.currentWeek, 1);
  assert.deepEqual(state.workouts, {});
});

test('isola JSON inválido e versões desconhecidas', () => {
  assert.deepEqual(parseStoredState('{'), createInitialState());
  assert.deepEqual(parseStoredState(JSON.stringify({ version: 99 })), createInitialState());
});

test('preserva um estado v2 válido', () => {
  const original = { ...createInitialState(), currentWeek: 3 };
  assert.deepEqual(parseStoredState(JSON.stringify(original)), original);
});
