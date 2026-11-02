'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, User as UserIcon } from 'lucide-react';

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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
      setError('Erro ao conectar ao servidor.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#191B20] border border-[#2B2F38] text-[#A78BFA] text-xl font-bold mb-3">
          日
        </div>
        <h1 className="text-xl font-semibold text-[#F1F1F1] tracking-tight">
          Nihongo<span className="text-[#A78BFA]">Club</span>
        </h1>
        <p className="text-xs text-[#9297A1] mt-1">
          Aprenda e compita com seus amigos
        </p>
      </div>

      <div className="bg-[#191B20] border border-[#2B2F38] rounded-xl p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#9297A1] mb-1.5">
              Usuário
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#9297A1]">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="seu_usuario"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#101114] border border-[#2B2F38] rounded-lg text-[#F1F1F1] placeholder-[#9297A1]/50 focus:outline-none focus:border-[#A78BFA] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9297A1] mb-1.5">
              Senha
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#9297A1]">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#101114] border border-[#2B2F38] rounded-lg text-[#F1F1F1] placeholder-[#9297A1]/50 focus:outline-none focus:border-[#A78BFA] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#A78BFA] hover:bg-[#906ffa] text-[#101114] font-medium text-sm transition-colors disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Entrar'}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-[#22252B] text-center">
          <p className="text-xs text-[#9297A1]">
            Não tem uma conta?{' '}
            <Link
              href="/register"
              className="text-[#A78BFA] hover:underline font-medium"
            >
              Criar conta
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
