import assert from 'node:assert/strict';
import test from 'node:test';

import { nextRetryDelay, syncLabel } from './sync-model.ts';

test('mantém falhas locais e limita o intervalo de nova tentativa', () => {
  assert.equal(nextRetryDelay(0), 1_000);
  assert.equal(nextRetryDelay(3), 8_000);
  assert.equal(nextRetryDelay(10), 30_000);
  assert.equal(syncLabel('offline'), 'Salvo neste aparelho');
  assert.equal(syncLabel('saving'), 'Salvando');
  assert.equal(syncLabel('saved'), 'Salvo');
});
