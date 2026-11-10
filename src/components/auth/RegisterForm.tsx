'use client';
import { PASSWORD_MAX_LENGTH, USERNAME_MAX_LENGTH } from '@/lib/auth/validation';
import { BrandName } from '@/components/ui/BrandName';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserRound, LockKeyhole, Eye, EyeOff, Loader2 } from 'lucide-react';

export function RegisterForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          displayName: username,
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao criar conta.');
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Erro de conexão ao servidor.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[414px] bg-[#151619] border border-[#292B30] rounded-[23px] px-8 py-9 sm:px-[34px] sm:py-[38px] shadow-2xl">
      {/* 1. Símbolo Japonês (Asset Oficial do Logo) */}
      <div className="flex justify-center mb-3">
        <Image
          src="/images/logo-sun.png"
          alt="日"
          width={75}
          height={61}
          priority
          className="h-[58px] w-auto object-contain select-none"
        />
      </div>

      {/* 2. Nome da Marca */}
      <h1 className="text-[32px] font-normal tracking-tight text-center leading-tight">
        <BrandName className="text-[#E8E8E8]" climbColor="#B83C45" />
      </h1>

      {/* 3. Subtítulo */}
      <p className="text-[13px] font-normal text-[#777980] text-center mt-2.5 mb-7">
        Crie sua conta. Comece sua jornada.
      </p>

      {/* Alerta de erro */}
      {error && (
        <div id="auth-error" role="alert" className="mb-4 p-3 text-xs rounded-[12px] bg-[#B83C45]/15 border border-[#B83C45]/30 text-[#D15A61] text-center">
          {error}
        </div>
      )}

      {/* Formulário */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="auth-username" className="block text-xs text-[#A1A3AA]">Usuário</label>
        {/* Campo Usuário */}
        <div className="h-[50px] bg-[#1D1F23] rounded-[15px] px-4 flex items-center gap-3.5 border border-transparent focus-within:border-[#292B30] transition-colors overflow-hidden">
          <UserRound className="w-[19px] h-[19px] text-[#85878D] shrink-0" strokeWidth={1.75} />
          <input
            id="auth-username"
            aria-label="Usuário"
            aria-invalid={!!error}
            aria-describedby={error ? "auth-error" : undefined}
            minLength={3}
            maxLength={USERNAME_MAX_LENGTH}
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            placeholder="Usuário"
            className="w-full h-full bg-transparent text-[14px] font-normal text-[#E8E8E8] placeholder-[#85878D] focus:outline-none"
          />
        </div>

        <label htmlFor="auth-password" className="block text-xs text-[#A1A3AA]">Senha</label>
        {/* Campo Senha */}
        <div className="h-[50px] bg-[#1D1F23] rounded-[15px] px-4 flex items-center gap-3.5 border border-transparent focus-within:border-[#292B30] transition-colors overflow-hidden">
          <LockKeyhole className="w-[19px] h-[19px] text-[#85878D] shrink-0" strokeWidth={1.75} />
          <input
            id="auth-password"
            aria-label="Senha"
            aria-invalid={!!error}
            aria-describedby={error ? "auth-error" : undefined}
            maxLength={PASSWORD_MAX_LENGTH}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Senha"
            className="w-full h-full bg-transparent text-[14px] font-normal text-[#E8E8E8] placeholder-[#85878D] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="text-[#85878D] hover:text-[#E8E8E8] transition-colors p-0.5 shrink-0"
            title={showPassword ? 'Ocultar senha' : 'Ver senha'}
          >
            {showPassword ? (
              <Eye className="w-[19px] h-[19px]" strokeWidth={1.75} />
            ) : (
              <EyeOff className="w-[19px] h-[19px]" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <label htmlFor="auth-confirm-password" className="block text-xs text-[#A1A3AA]">Confirmar senha</label>
        {/* Campo Confirmar Senha */}
        <div className="h-[50px] bg-[#1D1F23] rounded-[15px] px-4 flex items-center gap-3.5 border border-transparent focus-within:border-[#292B30] transition-colors overflow-hidden">
          <LockKeyhole className="w-[19px] h-[19px] text-[#85878D] shrink-0" strokeWidth={1.75} />
          <input
            id="auth-confirm-password"
            aria-label="Confirmar senha"
            maxLength={PASSWORD_MAX_LENGTH}
            type={showConfirmPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Confirmar Senha"
            className="w-full h-full bg-transparent text-[14px] font-normal text-[#E8E8E8] placeholder-[#85878D] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="text-[#85878D] hover:text-[#E8E8E8] transition-colors p-0.5 shrink-0"
            title={showConfirmPassword ? 'Ocultar senha' : 'Ver senha'}
          >
            {showConfirmPassword ? (
              <Eye className="w-[19px] h-[19px]" strokeWidth={1.75} />
            ) : (
              <EyeOff className="w-[19px] h-[19px]" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {/* Botão Criar Conta */}
        <div className="pt-[7px]">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-[44px] rounded-[14px] bg-[#B83C45] hover:bg-[#C94A52] active:bg-[#9E323A] text-white text-[14px] font-semibold transition-colors flex items-center justify-center disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              'Criar Conta'
            )}
          </button>
        </div>
      </form>

      {/* Divisor "ou" */}
      <div className="relative flex items-center justify-center my-4">
        <div className="w-full border-t border-[#292B30]" />
        <span className="absolute bg-[#151619] px-3 text-[12px] font-normal text-[#65666B]">
          ou
        </span>
      </div>

      {/* Botão Já tenho uma conta */}
      <Link
        href="/login"
        className="w-full h-[44px] rounded-[15px] border border-[#303238] hover:border-[#44474F] hover:bg-[#1D1F23]/60 bg-transparent text-[14px] font-normal text-[#E8E8E8] transition-colors flex items-center justify-center"
      >
        Já tenho uma conta
      </Link>
    </div>
  );
}
