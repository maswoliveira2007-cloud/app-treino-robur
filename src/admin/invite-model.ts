export type InviteStatus = 'pendente' | 'aceito' | 'expirado';
export interface InviteDates { accepted_at: string | null; expires_at: string }

export function normalizeInviteEmail(email: string): string { return email.trim().toLowerCase(); }
export function inviteStatus(invite: InviteDates, now = Date.now()): InviteStatus {
  if (invite.accepted_at) return 'aceito';
  return new Date(invite.expires_at).getTime() <= now ? 'expirado' : 'pendente';
}
