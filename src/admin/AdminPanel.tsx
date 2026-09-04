import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { supabase } from '../config/supabase.ts';
import { inviteStatus, normalizeInviteEmail } from './invite-model.ts';

interface InviteRow {
  id: string; email: string; role: 'member' | 'viewer'; accepted_at: string | null; expires_at: string; created_at: string;
}

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'viewer'>('member');
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('invites').select('id,email,role,accepted_at,expires_at,created_at').order('created_at', { ascending: false });
    setInvites((data ?? []) as InviteRow[]);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function sendInvite(target: string, targetRole = role) {
    if (!supabase) return;
    setBusy(true); setMessage(null);
    const { error } = await supabase.functions.invoke('invite-user', {
      body: { email: normalizeInviteEmail(target), role: targetRole, redirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) { setMessage('Não foi possível enviar o convite. Tente novamente.'); return; }
    setEmail(''); setMessage('Convite enviado.');
    await refresh();
  }
  function submit(event: FormEvent) { event.preventDefault(); void sendInvite(email); }

  return <div className="admin-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-panel" role="dialog" aria-modal="true" aria-labelledby="admin-title">
      <header><div><small>ADMINISTRAÇÃO</small><h2 id="admin-title">Convidar pessoas</h2></div><button onClick={onClose} aria-label="Fechar">×</button></header>
      <p>Somente quem receber um convite válido poderá criar uma conta.</p>
      <form onSubmit={submit}><input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="pessoa@email.com"/><select value={role} onChange={event => setRole(event.target.value as 'member' | 'viewer')} aria-label="Tipo de acesso"><option value="member">Treinar</option><option value="viewer">Só visualizar</option></select><button disabled={busy}>{busy ? 'Enviando…' : 'Enviar convite'}</button></form>
      {message && <div className="admin-message">{message}</div>}
      <div className="invite-list">{invites.map(invite => { const status = inviteStatus(invite); return <div key={invite.id}><span><strong>{invite.email}</strong><small className={status}>{status} • {invite.role === 'viewer' ? 'visualização' : 'treino'}</small></span>{status !== 'aceito' && <button disabled={busy} onClick={() => void sendInvite(invite.email, invite.role)}>Reenviar</button>}</div>; })}{!invites.length && <p>Nenhum convite enviado ainda.</p>}</div>
    </section>
  </div>;
}
