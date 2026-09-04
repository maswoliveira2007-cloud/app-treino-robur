import assert from 'node:assert/strict';
import test from 'node:test';
import type { Session } from '@supabase/supabase-js';

import { canEditTraining, resolveAuthStatus, type Profile } from './auth-model.ts';

const session = { user: { id: 'user-1' } } as Session;
const profile: Profile = { id: 'user-1', email: 'marco@example.com', display_name: 'Marco', role: 'admin' };

test('exige login sem sessão e nega sessão sem perfil autorizado', () => {
  assert.equal(resolveAuthStatus(null, null, false), 'signed-out');
  assert.equal(resolveAuthStatus(session, null, false), 'checking-access');
  assert.equal(resolveAuthStatus(session, null, true), 'denied');
  assert.equal(resolveAuthStatus(session, profile, true), 'ready');
});

test('aceita cache somente quando pertence à sessão', () => {
  assert.equal(resolveAuthStatus(session, { ...profile, id: 'other' }, true), 'denied');
});

test('visitante pode visualizar, mas não editar o treino', () => {
  assert.equal(canEditTraining('viewer'), false);
  assert.equal(canEditTraining('member'), true);
  assert.equal(canEditTraining('admin'), true);
});
