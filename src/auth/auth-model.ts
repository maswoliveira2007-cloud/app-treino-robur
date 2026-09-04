import type { Session } from '@supabase/supabase-js';

export type AuthStatus = 'checking-session' | 'signed-out' | 'checking-access' | 'ready' | 'denied';
export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  role: 'admin' | 'member' | 'viewer';
}

export function canEditTraining(role: Profile['role']): boolean { return role !== 'viewer'; }

export function resolveAuthStatus(session: Session | null, profile: Profile | null, checked: boolean): AuthStatus {
  if (!session) return 'signed-out';
  if (!checked) return 'checking-access';
  return profile?.id === session.user.id ? 'ready' : 'denied';
}

export function authMessage(error: { message?: string } | null): string | null {
  if (!error) return null;
  const message = error.message?.toLowerCase() ?? '';
  if (message.includes('invite') || message.includes('convite') || message.includes('403')) {
    return 'O acesso ao ROBUR depende de convite.';
  }
  return 'Não foi possível entrar agora. Tente novamente.';
}
