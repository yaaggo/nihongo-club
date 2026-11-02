'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { SessionUser } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { compressImageToFitLimit } from '@/lib/storage/client-compress';
import { Camera, Check, AlertCircle, Loader2 } from 'lucide-react';

interface ProfileEditorProps {
  user: SessionUser;
  createdAtText: string;
}

export function ProfileEditor({ user, createdAtText }: ProfileEditorProps) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState(user.display_name);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar_url);

  const [nameSaving, setNameSaving] = useState(false);
  const [nameSuccess, setNameSuccess] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(false);

    if (displayName.trim().length < 2) {
      setNameError('O nome deve conter pelo menos 2 caracteres.');
      return;
    }

    setNameSaving(true);
    try {
      const res = await fetch('/api/profile/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setNameError(data.error || 'Erro ao salvar nome.');
        setNameSaving(false);
        return;
      }

      setNameSuccess(true);
      setNameSaving(false);
      router.refresh();
      setTimeout(() => setNameSuccess(false), 3000);
    } catch {
      setNameError('Falha ao conectar ao servidor.');
      setNameSaving(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError(null);
    setAvatarSuccess(false);

    // Valida formato aceito
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('Formato inválido. Aceitamos apenas PNG, JPG e WebP.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploadingAvatar(true);

    try {
      // Se a imagem for maior que 2MB ou alta resolução, comprime automaticamente no navegador
      if (file.size > 1.8 * 1024 * 1024) {
        setUploadStatus('Comprimindo imagem para caber no limite...');
      } else {
        setUploadStatus('Otimizando imagem...');
      }

      const processedFile = await compressImageToFitLimit(file, 2 * 1024 * 1024);

      setUploadStatus('Enviando foto...');
      const formData = new FormData();
      formData.append('file', processedFile);

      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setAvatarError(data.error || 'Erro no envio da imagem.');
        setUploadingAvatar(false);
        setUploadStatus('');
        return;
      }

      setAvatarUrl(data.avatarUrl);
      setUploadingAvatar(false);
      setUploadStatus('');
      setAvatarSuccess(true);
      router.refresh();
      setTimeout(() => setAvatarSuccess(false), 3000);
    } catch (err: any) {
      setAvatarError(err?.message || 'Erro ao processar e enviar imagem.');
      setUploadingAvatar(false);
      setUploadStatus('');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  return (
    <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-6 sm:p-8">
      {/* Avatar & Basic Info */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-8 border-b border-[#292D35]">
        <div className="relative group">
          <Avatar src={avatarUrl} name={displayName} size="xl" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            title="Alterar foto de perfil"
            className="absolute bottom-0 right-0 p-2 rounded-full bg-[#0B0C0F] border border-[#292D35] text-[#F1F0ED] hover:text-[#B8323C] hover:border-[#B8323C] transition-colors shadow-md disabled:opacity-50"
          >
            {uploadingAvatar ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#B8323C]" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
          />
        </div>

        <div className="text-center sm:text-left flex-1">
          <h2 className="text-lg font-bold text-[#F1F0ED]">{displayName}</h2>
          <p className="text-xs text-[#A1A3AA] mt-0.5">@{user.username}</p>
          <p className="text-[11px] text-[#666A73] mt-2">
            Membro desde {createdAtText}
          </p>

          {uploadingAvatar && uploadStatus && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#B8323C]/10 border border-[#B8323C]/30 text-xs text-[#D15A61]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {uploadStatus}
            </div>
          )}

          {avatarSuccess && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6F9B80]/15 border border-[#6F9B80]/30 text-xs text-[#6F9B80]">
              <Check className="w-3.5 h-3.5" />
              Foto de perfil atualizada com sucesso!
            </div>
          )}

          {avatarError && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B8323C]/15 border border-[#B8323C]/30 text-xs text-[#D15A61]">
              <AlertCircle className="w-3.5 h-3.5" />
              {avatarError}
            </div>
          )}
        </div>
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSaveName} className="pt-6 space-y-4 max-w-md">
        <div>
          <label className="block text-xs font-medium text-[#A1A3AA] mb-1.5">
            Nome de exibição
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            className="w-full px-3 py-2 text-sm bg-[#0B0C0F] border border-[#292D35] rounded-lg text-[#F1F0ED] focus:outline-none focus:border-[#B8323C] transition-colors"
          />
          <span className="text-[10px] text-[#666A73] mt-1 block">
            Esse é o nome visível nas leaderboards e rankings para seus amigos.
          </span>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#A1A3AA] mb-1.5">
            Nome de usuário (imutável)
          </label>
          <input
            type="text"
            value={user.username}
            disabled
            className="w-full px-3 py-2 text-sm bg-[#0B0C0F]/60 border border-[#292D35]/50 rounded-lg text-[#666A73] cursor-not-allowed"
          />
        </div>

        {nameError && (
          <div className="p-3 text-xs rounded-lg bg-[#B8323C]/15 border border-[#B8323C]/30 text-[#D15A61]">
            {nameError}
          </div>
        )}

        {nameSuccess && (
          <div className="p-3 text-xs rounded-lg bg-[#6F9B80]/15 border border-[#6F9B80]/30 text-[#6F9B80] flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            Nome alterado com sucesso!
          </div>
        )}

        <button
          type="submit"
          disabled={nameSaving}
          className="inline-flex items-center gap-2 py-2 px-4 rounded-lg bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {nameSaving ? 'Salvando...' : 'Salvar Alterações'}
        </button>
      </form>
    </div>
  );
}
