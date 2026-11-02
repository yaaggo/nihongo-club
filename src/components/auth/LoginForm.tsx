'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, User as UserIcon, Eye, EyeOff, Loader2 } from 'lucide-react';

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Credenciais inválidas.');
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
    <div className="w-full max-w-[400px] mx-auto">
      {/* Brand & Hanko Motif */}
      <div className="text-center mb-6">
        <div className="relative inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#171A20] border border-[#292D35] text-[#F1F0ED] font-bold text-lg mb-3 shadow-lg group">
          <span className="font-serif">日</span>
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#B8323C] ring-2 ring-[#0B0C0F]" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F1F0ED]">
          Nihongo<span className="text-[#B8323C]">Club</span>
        </h1>
        <p className="text-xs text-[#A1A3AA] mt-1.5 tracking-wide">
          Aprenda japonês. Supere seus amigos.
        </p>
      </div>

      {/* Card */}
      <div className="bg-[#111318]/95 backdrop-blur-md border border-[#292D35] rounded-2xl p-6 sm:p-7 shadow-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs rounded-xl bg-[#B8323C]/10 border border-[#B8323C]/30 text-[#D15A61]">
              {error}
            </div>
          )}

          {/* Username */}
          <div>
            <label className="block text-xs font-medium text-[#A1A3AA] mb-1.5">
              Nome de usuário
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#666A73]">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="seu_usuario"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B0C0F] border border-[#292D35] rounded-xl text-[#F1F0ED] placeholder-[#666A73] focus:outline-none focus:border-[#B8323C] transition-colors"
              />
            </div>
          </div>

          {/* Password with View/Hide toggle */}
          <div>
            <label className="block text-xs font-medium text-[#A1A3AA] mb-1.5">
              Senha
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#666A73]">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#0B0C0F] border border-[#292D35] rounded-xl text-[#F1F0ED] placeholder-[#666A73] focus:outline-none focus:border-[#B8323C] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#666A73] hover:text-[#A1A3AA] transition-colors"
                title={showPassword ? 'Ocultar senha' : 'Ver senha'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Primary Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] font-medium text-sm transition-all shadow-md disabled:opacity-50 mt-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Entrando...</span>
              </>
            ) : (
              <>
                <span>Entrar</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Divider with "ou" */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#292D35]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase">
            <span className="bg-[#111318] px-3 text-[#666A73] font-medium">
              ou
            </span>
          </div>
        </div>

        {/* Secondary Button: Criar conta */}
        <Link
          href="/register"
          className="w-full flex items-center justify-center py-2.5 px-4 rounded-xl bg-[#171A20] hover:bg-[#1E222A] border border-[#292D35] text-sm text-[#F1F0ED] font-medium transition-colors"
        >
          Criar conta
        </Link>
      </div>
    </div>
  );
}
