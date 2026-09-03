import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveThemePreference } from './theme.ts';

test('aceita somente as preferências claro e escuro', () => {
  assert.equal(resolveThemePreference('dark'), 'dark');
  assert.equal(resolveThemePreference('light'), 'light');
  assert.equal(resolveThemePreference('sepia'), 'light');
  assert.equal(resolveThemePreference(null), 'light');
});
