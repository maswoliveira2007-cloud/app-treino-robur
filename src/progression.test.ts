import assert from 'node:assert/strict';
import test from 'node:test';

import { suggestNextLoad } from './progression.ts';

test('sugere aumento apenas no topo da faixa e fora da recuperação', () => {
  assert.deepEqual(suggestNextLoad({ phase: 'Domínio', repMin: 6, repMax: 10, sets: [{ load: 50, reps: 10 }], increment: 2.5 }), {
    kind: 'increase', load: 52.5, message: 'Se manteve o RIR-alvo, experimente 52,5 kg.',
  });
  assert.equal(suggestNextLoad({ phase: 'Recuperação', repMin: 10, repMax: 12, sets: [{ load: 50, reps: 12 }], increment: 2.5 }).kind, 'hold');
});

test('mantém dentro da faixa e pede revisão abaixo dela', () => {
  assert.equal(suggestNextLoad({ phase: 'Força', repMin: 4, repMax: 6, sets: [{ load: 100, reps: 5 }], increment: 5 }).kind, 'hold');
  assert.equal(suggestNextLoad({ phase: 'Força', repMin: 4, repMax: 6, sets: [{ load: 100, reps: 3 }], increment: 5 }).kind, 'review');
});
