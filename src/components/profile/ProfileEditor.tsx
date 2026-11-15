'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, ImagePlus, Pencil, X } from 'lucide-react';
import type { Profile } from '@/types';
import { DEFAULT_PROFILE_BANNER } from '@/lib/profile/daily';
import { ImageCropDialog } from './ImageCropDialog';
import { KanaKeyboardSettings, PasswordChange, SessionSettings, SoundSettings } from './AccountSettings';

type Draft = { file: File; url: string } | null;
export function ProfileEditor({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="profile-button profile-edit-button" onClick={() => setOpen(true)}><Pencil size={17}/>Editar perfil</button>
    {open && <EditDialog profile={profile} onClose={() => setOpen(false)} onSaved={(value) => { onSaved(value); setOpen(false); }}/>}</>;
}
function EditDialog({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: (profile: Profile) => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null), bannerInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.display_name), [bio, setBio] = useState(profile.bio ?? '');
  const [avatar, setAvatar] = useState<Draft>(null), [banner, setBanner] = useState<Draft>(null);
  const [resetBanner, setResetBanner] = useState(false);
  const [crop, setCrop] = useState<{ file: File; kind: 'avatar' | 'banner' } | null>(null);
  const [saving, setSaving] = useState(false), [error, setError] = useState('');
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    const draftUrls = urls.current;
    document.body.style.overflow = 'hidden'; dialog.current?.showModal();
    return () => { document.body.style.overflow = overflow; prior?.focus(); draftUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, []);
  function choose(file: File | undefined, kind: 'avatar' | 'banner') {
    setError('');
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { setError('Escolha uma imagem PNG, JPG ou WebP de até 20 MB.'); return; }
    setCrop({ file, kind });
  }
  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const body = new FormData(); body.set('displayName', name.trim()); body.set('bio', bio.trim());
      if (avatar) body.set('avatar', avatar.file);
      if (banner) body.set('banner', banner.file);
      if (resetBanner) body.set('resetBanner', '1');
      const response = await fetch('/api/profile/update', { method: 'POST', body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível salvar o perfil.');
      onSaved(data.profile); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Erro ao salvar o perfil.'); setSaving(false); }
  }
  return <>
    <dialog ref={dialog} className="profile-dialog edit-profile-dialog" aria-labelledby="edit-profile-title" onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
      <header><div><p>SUA IDENTIDADE NO CLUBE</p><h2 id="edit-profile-title">Editar perfil</h2></div><button type="button" aria-label="Fechar edição" onClick={onClose} disabled={saving}><X size={20}/></button></header>
      <form onSubmit={save}>
        <div className="profile-editor-images">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="profile-editor-banner" src={banner?.url ?? (resetBanner ? DEFAULT_PROFILE_BANNER : profile.banner_url || DEFAULT_PROFILE_BANNER)} alt="Prévia do banner"/>
          <button type="button" className="profile-button" onClick={() => bannerInput.current?.click()} disabled={saving}><ImagePlus size={16}/>Trocar banner</button>
          <div className="profile-editor-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {(avatar?.url || profile.avatar_url) ? <img src={avatar?.url || profile.avatar_url!} alt="Prévia da foto"/> : <span>{name.slice(0, 1)}</span>}
            <button type="button" aria-label="Trocar foto de perfil" onClick={() => avatarInput.current?.click()} disabled={saving}><Camera size={17}/></button>
          </div>
        </div>
        <div className="profile-editor-fields">
          <button type="button" className="profile-text-button" onClick={() => { setBanner(null); setResetBanner(true); }} disabled={saving}>Usar banner padrão</button>
          <label>Nome de exibição<input value={name} minLength={2} maxLength={50} required onChange={(event) => setName(event.target.value)} disabled={saving}/></label>
          <label>Bio<textarea value={bio} maxLength={240} rows={3} placeholder="Conte um pouco sobre sua jornada com o japonês…" onChange={(event) => setBio(event.target.value)} disabled={saving}/><small>{bio.length}/240</small></label>
          <p className="profile-editor-hint">Seu nome, bio e imagens ficam visíveis no perfil público. As imagens só serão enviadas ao salvar.</p>
          {error && <p role="alert" className="profile-error">{error}</p>}
          <PasswordChange/>
          <SessionSettings/>
          <SoundSettings/>
          <KanaKeyboardSettings/>
        </div>
        <input ref={avatarInput} aria-label="Arquivo da foto de perfil" type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { choose(event.target.files?.[0], 'avatar'); event.target.value = ''; }}/>
        <input ref={bannerInput} aria-label="Arquivo do banner" type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { choose(event.target.files?.[0], 'banner'); event.target.value = ''; }}/>
        <footer><button type="button" className="profile-button" onClick={onClose} disabled={saving}>Cancelar</button><button type="submit" className="profile-button profile-primary" disabled={saving || name.trim().length < 2}>{saving ? 'Salvando…' : 'Salvar alterações'}</button></footer>
      </form>
    </dialog>
    {crop && <ImageCropDialog file={crop.file} kind={crop.kind} onCancel={() => setCrop(null)} onConfirm={(file) => { const url = URL.createObjectURL(file); urls.current.push(url); if (crop.kind === 'avatar') setAvatar({ file, url }); else { setBanner({ file, url }); setResetBanner(false); } setCrop(null); }}/>}
  </>;
}
