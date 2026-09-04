import assert from 'node:assert/strict';
import test from 'node:test';

import { acknowledge, enqueue, markAttempt } from './queue.ts';
import type { SyncOperation } from './types.ts';

const operation = (key: string, updatedAt: string, load: number): SyncOperation => ({
  key, kind: 'set', payload: { load }, updatedAt, attempts: 0,
});

test('substitui operação antiga com a mesma chave determinística', () => {
  const oldOp = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:00:00.000Z', 20);
  const newOp = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:01:00.000Z', 22.5);
  assert.deepEqual(enqueue(enqueue([], oldOp), newOp), [newOp]);
  assert.deepEqual(enqueue([newOp], oldOp), [newOp]);
});

test('confirma somente a operação enviada e registra tentativas sem mutar', () => {
  const first = operation('first', '2026-09-03T10:00:00.000Z', 20);
  const second = operation('second', '2026-09-03T10:01:00.000Z', 30);
  assert.deepEqual(acknowledge([first, second], first), [second]);
  assert.equal(markAttempt([first], 'first')[0].attempts, 1);
  assert.equal(first.attempts, 0);
});

test('não apaga uma edição mais nova ao confirmar a requisição anterior', () => {
  const sent = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:00:00.000Z', 5);
  const editedWhileSending = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:00:01.000Z', 50);
  assert.deepEqual(acknowledge([editedWhileSending], sent), [editedWhileSending]);
});
