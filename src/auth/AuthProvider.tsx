import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';

import { isSupabaseConfigured, supabase } from '../config/supabase.ts';
import { AuthScreen } from './AuthScreen.tsx';
import { authMessage, resolveAuthStatus, type AuthStatus, type Profile } from './auth-model.ts';

interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  profile: Profile | null;
  signInWithGoogle: () => Promise<void>;
  sendMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const cacheKey = (userId: string) => `robur:profile:${userId}`;

function cachedProfile(userId: string): Profile | null {
  try {
    const value = JSON.parse(localStorage.getItem(cacheKey(userId)) ?? 'null') as Profile | null;
    return value?.id === userId ? value : null;
  } catch { return null; }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checked, setChecked] = useState(false);
  const [starting, setStarting] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const fetchProfile = useCallback(async (activeSession: Session | null) => {
    setSession(activeSession);
    setChecked(false);
    setMessage(null);
    if (!activeSession || !supabase) { setProfile(null); setChecked(true); return; }
    if (!navigator.onLine) {
      setProfile(cachedProfile(activeSession.user.id));
      setChecked(true);
      return;
    }
    const result = await supabase.from('profiles').select('id,email,display_name,role')
      .eq('id', activeSession.user.id).maybeSingle();
    const nextProfile = result.data as Profile | null;
    if (!result.error && nextProfile) {
      localStorage.setItem(cacheKey(activeSession.user.id), JSON.stringify(nextProfile));
      await supabase.rpc('accept_my_invite');
      setProfile(nextProfile);
    } else {
      setProfile(null);
      if (result.error) setMessage(authMessage(result.error));
    }
    setChecked(true);
  }, []);

  useEffect(() => {
    if (!supabase) { setStarting(false); setChecked(true); return; }
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      return fetchProfile(data.session).finally(() => { if (active) setStarting(false); });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) void fetchProfile(nextSession);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [fetchProfile]);

  const value = useMemo<AuthContextValue>(() => ({
    status: starting ? 'checking-session' : resolveAuthStatus(session, profile, checked),
    session,
    profile,
    async signInWithGoogle() {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
      setMessage(authMessage(error));
    },
    async sendMagicLink(email: string) {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
      });
      if (error) { setMessage(authMessage(error)); throw error; }
    },
    async signOut() {
      if (session) localStorage.removeItem(cacheKey(session.user.id));
      await supabase?.auth.signOut();
      setProfile(null);
    },
    async refreshProfile() { await fetchProfile(session); },
  }), [checked, fetchProfile, profile, session, starting]);

  const status = value.status;
  return <AuthContext.Provider value={value}>
    {status === 'ready' ? children : <AuthScreen status={status} message={message} configured={isSupabaseConfigured}/>} 
  </AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return value;
}
