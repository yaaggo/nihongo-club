'use client';
import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Keyboard, KeyRound, Volume2, VolumeX } from 'lucide-react';
import { getSfxSettings, playSfx, setSfxSettings, subscribeSfx } from '@/lib/audio/sfx';
import { playJapaneseText } from '@/lib/audio/speech';
import { ARCHIVE_VOICES, audioArchiveBase } from '@/lib/audio/audio-file';
import { getVoiceSettings, setVoiceSettings, subscribeVoice, VOICE_DEFAULTS } from '@/lib/audio/voice-settings';
import { validatePassword } from '@/lib/auth/validation';
import { getKanaKeyboardEnabled, setKanaKeyboardEnabled, subscribeKanaKeyboard } from '@/lib/exercises/kana-keyboard-settings';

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

const SERVER_SFX = { enabled: true, volume: 0.6 };

const VOICE_SAMPLE = 'こんにちは';

/** Sons deste aparelho: efeitos e voz japonesa, cada um com liga/desliga, volume e botão para ouvir. Salva na hora (não depende do botão Salvar). */
export function SoundSettings() {
  const settings = useSyncExternalStore(subscribeSfx, getSfxSettings, () => SERVER_SFX);
  const voice = useSyncExternalStore(subscribeVoice, getVoiceSettings, () => VOICE_DEFAULTS);
  const anyOn = settings.enabled || voice.enabled;
  return <section className="profile-editor-section" aria-labelledby="sound-settings-title">
    <h3 id="sound-settings-title">{anyOn ? <Volume2 size={15}/> : <VolumeX size={15}/>}Sons</h3>
    <label className="profile-switch"><input type="checkbox" role="switch" checked={settings.enabled} onChange={(event) => { setSfxSettings({ enabled: event.target.checked }); if (event.target.checked) playSfx('correct', { force: true }); }}/><span>Efeitos sonoros nos exercícios e duelos</span></label>
    <label className="profile-volume">Volume
      <input type="range" min={0} max={100} step={5} value={Math.round(settings.volume * 100)} disabled={!settings.enabled} aria-label="Volume dos efeitos sonoros"
        onChange={(event) => setSfxSettings({ volume: Number(event.target.value) / 100 })} onPointerUp={() => playSfx('correct')} onKeyUp={() => playSfx('correct')}/>
    </label>
    <div className="profile-sound-tests">{([['correct', 'Acerto'], ['wrong', 'Erro'], ['complete', 'Conclusão'], ['rankup', 'Subida de elo']] as const).map(([name, label]) =>
      <button key={name} type="button" className="profile-text-button" onClick={() => playSfx(name, { force: true })}>Ouvir: {label}</button>)}</div>
    <label className="profile-switch profile-switch-voice"><input type="checkbox" role="switch" checked={voice.enabled} onChange={(event) => { setVoiceSettings({ enabled: event.target.checked }); if (event.target.checked) playJapaneseText(VOICE_SAMPLE); }}/><span>Voz que pronuncia o japonês</span></label>
    <label className="profile-volume">Volume
      <input type="range" min={0} max={100} step={5} value={Math.round(voice.volume * 100)} disabled={!voice.enabled} aria-label="Volume da voz japonesa"
        onChange={(event) => setVoiceSettings({ volume: Number(event.target.value) / 100 })} onPointerUp={() => playJapaneseText(VOICE_SAMPLE)} onKeyUp={() => playJapaneseText(VOICE_SAMPLE)}/>
    </label>
    {audioArchiveBase() && <fieldset className="profile-voice-choice" disabled={!voice.enabled}>
      <legend>Voz</legend>
      {ARCHIVE_VOICES.map((option) => <label key={option.id}>
        <input type="radio" name="japanese-voice" value={option.id} checked={voice.voice === option.id}
          onChange={() => { setVoiceSettings({ voice: option.id }); playJapaneseText(VOICE_SAMPLE); }}/>
        <span>{option.label}</span>
      </label>)}
    </fieldset>}
    <div className="profile-sound-tests"><button type="button" className="profile-text-button" disabled={!voice.enabled} onClick={() => playJapaneseText(VOICE_SAMPLE)}>Ouvir: Voz</button></div>
    <p className="profile-editor-hint">Valem só para este aparelho.</p>
  </section>;
}

/** Teclado de kana nas questões de montagem. Desligado, as questões voltam à grade de peças de antes. Salva na hora e vale só neste aparelho. */
export function KanaKeyboardSettings() {
  const enabled = useSyncExternalStore(subscribeKanaKeyboard, getKanaKeyboardEnabled, () => true);
  return <section className="profile-editor-section" aria-labelledby="kana-keyboard-title">
    <h3 id="kana-keyboard-title"><Keyboard size={15}/>Teclado de kana</h3>
    <label className="profile-switch"><input type="checkbox" role="switch" checked={enabled} onChange={(event) => setKanaKeyboardEnabled(event.target.checked)}/><span>Usar o teclado de kana nas questões de montar</span></label>
    <p className="profile-editor-hint">Desligado, as questões voltam à grade com todas as peças. Vale só para este aparelho.</p>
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
