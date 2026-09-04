import { useState } from 'react';
import { useAuth } from './AuthProvider.tsx';

export function ProfileMenu({ syncStatus = 'Salvo', onAdmin }: { syncStatus?: string; onAdmin?: () => void }) {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  if (!profile) return null;
  const initial = (profile.display_name || profile.email).slice(0, 1).toUpperCase();
  return <div className="profile-menu">
    <button className="profile-trigger" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label="Abrir perfil">{initial}</button>
    {open && <div className="profile-popover">
      <strong>{profile.display_name || 'Atleta ROBUR'}</strong><span>{profile.email}</span>
      <div className="profile-role">{profile.role === 'admin' ? 'Administrador' : profile.role === 'viewer' ? 'Somente leitura' : 'Atleta'}</div>
      <div className="sync-state"><i/>{syncStatus}</div>
      {profile.role === 'admin' && onAdmin && <button onClick={() => { setOpen(false); onAdmin(); }}>Gerenciar convites</button>}
      <button onClick={() => void signOut()}>Sair</button>
    </div>}
  </div>;
}
