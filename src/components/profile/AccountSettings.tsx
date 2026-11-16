'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { playSfx } from '@/lib/audio/sfx';
import { validatePassword } from '@/lib/auth/validation';

export function SessionSettings() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function signOutEverywhere() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/logout-all', { method: 'POST' });
      if (!response.ok) throw new Error('Não foi possível encerrar as sessões. Tente novamente.');
      router.replace('/login'); router.refresh();
    } catch (error) { setError(error instanceof Error ? error.message : 'Erro ao encerrar sessões.'); setBusy(false); }
  }
  return <section className="profile-editor-section" aria-labelledby="sessions-title">
    <h3 id="sessions-title">Sessões</h3>
    <p className="profile-editor-hint">Encerra o acesso em todos os aparelhos, incluindo este. Você precisará entrar novamente.</p>
    <button type="button" className="profile-button" disabled={busy} onClick={() => void signOutEverywhere()}>{busy ? 'Encerrando…' : 'Sair de todos os aparelhos'}</button>
    {error && <p className="profile-error" role="alert">{error}</p>}
  </section>;
}

/** Troca de senha: pede a atual, a nova e a confirmação. Enter aqui não envia o formulário do perfil. */
export function PasswordChange() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(''), [next, setNext] = useState(''), [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false), [error, setError] = useState(''), [done, setDone] = useState(false);

  async function submit() {
    if (saving) return;
    setError(''); setDone(false);
    if (!current || !next || !confirm) { setError('Preencha a senha atual, a nova senha e a confirmação.'); return; }
    const validation = validatePassword(next, confirm);
    if (!validation.valid) { setError(validation.error!); return; }
    setSaving(true);
    try {
      const response = await fetch('/api/profile/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: current, newPassword: next, confirmPassword: confirm }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Não foi possível trocar a senha.');
      setCurrent(''); setNext(''); setConfirm(''); setDone(true); setOpen(false); playSfx('complete');
    } catch (err) { setError(err instanceof Error ? err.message : 'Erro ao trocar a senha.'); playSfx('wrong'); }
    finally { setSaving(false); }
  }
  const enter = (event: React.KeyboardEvent) => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } };

  return <section className="profile-editor-section" aria-labelledby="password-title">
    <h3 id="password-title"><KeyRound size={15}/>Senha</h3>
    {done && <p role="status" className="profile-success">Senha alterada. As outras sessões foram encerradas.</p>}
    {!open ? <button type="button" className="profile-button" onClick={() => { setOpen(true); setDone(false); }}>Alterar senha</button> : <div className="profile-password-fields">
      <label>Senha atual<input type="password" autoComplete="current-password" value={current} maxLength={256} onChange={(event) => setCurrent(event.target.value)} onKeyDown={enter} disabled={saving}/></label>
      <label>Nova senha<input type="password" autoComplete="new-password" value={next} minLength={6} maxLength={256} onChange={(event) => setNext(event.target.value)} onKeyDown={enter} disabled={saving}/></label>
      <label>Confirmar nova senha<input type="password" autoComplete="new-password" value={confirm} maxLength={256} onChange={(event) => setConfirm(event.target.value)} onKeyDown={enter} disabled={saving}/></label>
      {error && <p role="alert" className="profile-error">{error}</p>}
      <div className="profile-password-actions"><button type="button" className="profile-button" onClick={() => { setOpen(false); setError(''); setCurrent(''); setNext(''); setConfirm(''); }} disabled={saving}>Cancelar</button>
        <button type="button" className="profile-button profile-primary" onClick={() => void submit()} disabled={saving}>{saving ? 'Salvando…' : 'Salvar nova senha'}</button></div>
    </div>}
  </section>;
}
