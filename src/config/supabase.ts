import { createClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

export function readSupabaseConfig(env: Record<string, string | undefined>): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function googleAuthEnabled(env: Record<string, string | undefined>): boolean {
  return env.VITE_GOOGLE_AUTH_ENABLED === 'true';
}

const runtimeEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
const config = readSupabaseConfig(runtimeEnv);

export const isSupabaseConfigured = Boolean(config);
export const isGoogleAuthEnabled = googleAuthEnabled(runtimeEnv);
export const supabase = config
  ? createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
