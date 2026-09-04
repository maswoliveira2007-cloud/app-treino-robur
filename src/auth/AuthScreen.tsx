import { useState, type FormEvent } from 'react';

import { useAuth } from './AuthProvider.tsx';
import type { AuthStatus } from './auth-model.ts';
import { isGoogleAuthEnabled } from '../config/supabase.ts';

export function AuthScreen({ status, message, configured }: { status: AuthStatus; message: string | null; configured: boolean }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await auth.sendMagicLink(email); setSent(true); } catch { setSent(false); } finally { setBusy(false); }
  }

  if (status === 'checking-session' || status === 'checking-access') {
    return <main className="auth-shell"><div className="auth-brand">ROB<span>UR</span></div><div className="auth-loader"/><p>Preparando seu treino…</p></main>;
  }
  if (status === 'denied') {
    return <main className="auth-shell"><div className="auth-card"><div className="auth-brand">ROB<span>UR</span></div><h1>Acesso por convite</h1><p>{message ?? 'Este e-mail ainda não foi convidado para o ROBUR.'}</p><button className="auth-secondary" onClick={() => void auth.signOut()}>Usar outro e-mail</button></div></main>;
  }
  return <main className="auth-shell"><div className="auth-card">
    <div className="auth-brand">ROB<span>UR</span></div>
    <div><small>TREINO COM INTENÇÃO</small><h1>Entre e continue.</h1><p>Suas cargas, semanas e evolução ficam salvas em todos os seus aparelhos.</p></div>
    {!configured && <div className="auth-notice">O Supabase ainda precisa ser conectado a esta instalação.</div>}
    {isGoogleAuthEnabled && <><button className="auth-google" disabled={!configured || busy} onClick={() => void auth.signInWithGoogle()}><span>G</span> Continuar com Google</button><div className="auth-divider"><span>ou</span></div></>}
    <form onSubmit={submit}><label><span>E-mail</span><input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="voce@email.com"/></label><button className="auth-primary" disabled={!configured || busy}>{busy ? 'Enviando…' : 'Receber link de acesso'}</button></form>
    {sent && <div className="auth-success">Link enviado. Abra seu e-mail neste aparelho para entrar.</div>}
    {message && <div className="auth-error">{message}</div>}
    <footer>O ROBUR é privado. Apenas pessoas convidadas podem entrar.</footer>
  </div></main>;
}
