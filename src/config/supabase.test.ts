import assert from 'node:assert/strict';
import test from 'node:test';

import { readSupabaseConfig } from './supabase.ts';

test('requires both public Supabase variables', () => {
  assert.equal(readSupabaseConfig({}), null);
  assert.equal(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co' }), null);
  assert.deepEqual(readSupabaseConfig({
    VITE_SUPABASE_URL: 'https://abc.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
  }), {
    url: 'https://abc.supabase.co',
    publishableKey: 'sb_publishable_example',
  });
});

test('ignores whitespace-only values', () => {
  assert.equal(readSupabaseConfig({
    VITE_SUPABASE_URL: ' ',
    VITE_SUPABASE_PUBLISHABLE_KEY: '\n',
  }), null);
});
