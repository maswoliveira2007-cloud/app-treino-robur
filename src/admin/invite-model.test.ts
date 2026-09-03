import assert from 'node:assert/strict';
import test from 'node:test';

import { inviteStatus, normalizeInviteEmail } from './invite-model.ts';

test('normaliza convite e deriva seu estado visível', () => {
  assert.equal(normalizeInviteEmail(' Pessoa@Example.COM '), 'pessoa@example.com');
  assert.equal(inviteStatus({ accepted_at: '2026-09-03T12:00:00Z', expires_at: '2026-09-10T12:00:00Z' }, Date.now()), 'aceito');
  assert.equal(inviteStatus({ accepted_at: null, expires_at: '2020-01-01T00:00:00Z' }, Date.now()), 'expirado');
  assert.equal(inviteStatus({ accepted_at: null, expires_at: '2099-01-01T00:00:00Z' }, Date.now()), 'pendente');
});
