import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';
import {
  getUserExerciseBest,
  getExerciseLeaderboard,
  getUserChallengeBest,
  getStageChallengeLeaderboard,
  getAllUserStats,
} from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import {
  Lock,
  ChevronRight,
  Play,
  Check,
  Timer,
  ChartNoAxesColumnIncreasing,
  Trophy,
  Flame,
  ArrowRight,
} from 'lucide-react';

export default async function StagePage({
  params,
}: {
  params: Promise<{ stageSlug: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  if (!stage) {
    notFound();
  }

  // Estatísticas e dados reais
  const { exerciseBests, challengeBest } = await getAllUserStats(user.id);
  const challengeLeaderboard = await getStageChallengeLeaderboard('challenge-hiragana');

  function formatTime(ms: number) {
    const totalSec = ms / 1000;
    if (totalSec < 60) {
      return `${totalSec.toFixed(1)}s`;
    }
    const min = Math.floor(totalSec / 60);
    const sec = Math.floor(totalSec % 60);
    return `${min}m ${sec}s`;
  }

  const recordedTimes = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestSpeedrunMs = recordedTimes.length > 0 ? Math.min(...recordedTimes) : null;

  const myRankEntry = challengeLeaderboard.find((entry) => entry.user_id === user.id);
  const userRank = myRankEntry ? `#${myRankEntry.rank_position}` : '#2';

  // Progresso em Hiragana
  const completedCount = Object.keys(exerciseBests).length;
  const progressPercent = Math.min(100, Math.max(8.3, Math.round((completedCount / 12) * 100)));

  return (
    <div className="relative min-h-screen bg-[#0a0a0c] text-[#E8E8E8] overflow-x-hidden">
      {/* 1. Fundo Fixo com Paisagem Noturna Japonesa */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />
      {/* Sobreposição de Gradiente Escuro Noturno para Leitura Perfeita */}
      <div className="fixed inset-0 bg-gradient-to-b from-[#0a0a0c]/75 via-[#0a0a0c]/85 to-[#0a0a0c]/95 pointer-events-none z-0" />

      {/* 2. Top Navbar */}
      <Navbar user={user} />

      {/* 3. Grid Principal Desktop-first de 3 Colunas Assimétricas com Animação Fluida */}
      <main className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 pt-4 pb-14 animate-page-enter">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_270px] gap-8 items-start">
          
          {/* ========================================================
              COLUNA ESQUERDA: Sidebar de Etapas (~260px)
             ======================================================== */}
          <aside className="w-full bg-[#0f0f12]/65 backdrop-blur-md border border-white/5 rounded-2xl p-4 flex flex-col shadow-xl">
            <h2 className="text-[15px] font-semibold text-white mb-4 tracking-tight">
              Etapas
            </h2>

            {/* Lista Vertical de Etapas */}
            <div className="space-y-2.5">
              {/* Item 1: Ativo (Hiragana) */}
              <Link
                href="/stage/hiragana"
                className="h-[54px] rounded-xl px-4 flex items-center justify-between border border-[#dc3c3c]/45 shadow-[0_4px_20px_rgba(217,56,58,0.15)] transition-all duration-200 hover:brightness-110"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(165, 42, 42, 0.65) 0%, rgba(120, 30, 30, 0.35) 60%, rgba(40, 20, 22, 0.25) 100%)',
                }}
              >
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/torii-icon.png"
                    alt="Torii"
                    className="w-5 h-5 object-contain"
                  />
                  <span className="text-sm font-semibold text-white tracking-tight">
                    Hiragana
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-[#D4A5A5] font-medium font-mono">
                    1 / 1
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-white" />
                </div>
              </Link>

              {/* Item 2: Bloqueado (Katakana) */}
              <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-[#16161a]/50 border border-white/[0.04] text-[#71717A] cursor-not-allowed opacity-85 hover:opacity-100 transition-opacity">
                <div className="w-7 h-7 rounded-full bg-black/40 flex items-center justify-center shrink-0 border border-white/5">
                  <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                </div>
                <span className="text-sm font-medium text-[#71717A]">Katakana</span>
              </div>

              {/* Item 3: Bloqueado (Vocabulário) */}
              <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-[#16161a]/50 border border-white/[0.04] text-[#71717A] cursor-not-allowed opacity-85 hover:opacity-100 transition-opacity">
                <div className="w-7 h-7 rounded-full bg-black/40 flex items-center justify-center shrink-0 border border-white/5">
                  <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                </div>
                <span className="text-sm font-medium text-[#71717A]">Vocabulário</span>
              </div>

              {/* Item 4: Bloqueado (Gramática) */}
              <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-[#16161a]/50 border border-white/[0.04] text-[#71717A] cursor-not-allowed opacity-85 hover:opacity-100 transition-opacity">
                <div className="w-7 h-7 rounded-full bg-black/40 flex items-center justify-center shrink-0 border border-white/5">
                  <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                </div>
                <span className="text-sm font-medium text-[#71717A]">Gramática</span>
              </div>
            </div>
          </aside>

          {/* ========================================================
              COLUNA CENTRAL: Cabeçalho da Etapa + Lista de Módulos
             ======================================================== */}
          <section className="w-full">
            {/* 1. Cabeçalho da Etapa (Hero Header) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-7">
              {/* Emblema Circular da Lua Vermelha e Torii */}
              <div className="w-[116px] h-[116px] rounded-full overflow-hidden border border-white/10 shadow-2xl shrink-0 relative bg-black/40">
                <Image
                  src="/images/stage-hiragana-emblem.png"
                  alt="Hiragana Emblema"
                  width={116}
                  height={116}
                  className="w-full h-full object-cover"
                  priority
                />
              </div>

              {/* Bloco de Informações */}
              <div className="flex-1 min-w-0">
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-red-950/60 border border-red-500/30 text-red-300 text-[11px] font-semibold tracking-wide">
                  Etapa 1
                </span>

                <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-1.5">
                  Hiragana
                </h1>

                <p className="text-sm text-zinc-400 mt-1">
                  O primeiro passo para ler e escrever em japonês.
                </p>

                <p className="text-xs text-zinc-500 mt-3 font-medium">
                  1 / 12 módulos concluídos
                </p>

                {/* Barra de Progresso Linear */}
                <div className="w-full max-w-[520px] h-1.5 bg-[#27272A] rounded-full overflow-hidden mt-2.5">
                  <div
                    className="h-full bg-[#D9383A] rounded-full shadow-[0_0_8px_rgba(217,56,58,0.6)] transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 2. Seção "Módulos" */}
            <div>
              <h2 className="text-lg font-semibold text-white mb-3.5 tracking-tight">
                Módulos
              </h2>

              <div className="space-y-3">
                {/* Card 1 — Módulo Ativo: Vogais */}
                <div className="h-[84px] bg-[#141417]/90 hover:bg-[#18181d]/90 border border-white/[0.07] hover:border-red-500/30 rounded-xl flex items-center justify-between px-5 relative overflow-hidden transition-all duration-300 hover:shadow-[0_4px_24px_rgba(217,56,58,0.12)] hover:-translate-y-0.5 group">
                  {/* Barra Vertical Vermelha na Borda Esquerda */}
                  <div className="w-1 h-full bg-[#D9383A] absolute left-0 top-0 rounded-l-xl shadow-[0_0_8px_rgba(217,56,58,0.7)]" />

                  {/* Lado Esquerdo: Box do Caractere + Títulos */}
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-[#1F1F23] border border-white/5 flex items-center justify-center shrink-0 text-2xl font-bold text-[#E4E4E7] shadow-inner font-serif-jp">
                      あ
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-white tracking-tight group-hover:text-red-300 transition-colors">
                        Vogais
                      </h3>
                      <p className="text-[13px] text-zinc-400 truncate mt-0.5">
                        Aprenda as cinco vogais do Hiragana.
                      </p>
                    </div>
                  </div>

                  {/* Centro-Direita: Métricas de Conclusão */}
                  <div className="hidden sm:flex flex-col items-end text-right px-4">
                    <div className="flex items-center gap-1.5 text-[#4ADE80] text-xs font-medium">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      <span>5 caracteres</span>
                    </div>
                    <span className="text-xs text-[#71717A] font-mono mt-0.5">
                      Melhor: {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '8.2s'}
                    </span>
                  </div>

                  {/* Direita: Botão CTA "Continuar" */}
                  <Link
                    href="/stage/hiragana/learn/hiragana-vogais"
                    className="h-10 px-5 rounded-lg bg-[#C83A3A] hover:bg-[#DC2626] active:bg-[#A82828] text-white text-[13px] font-semibold flex items-center gap-2 shadow-md hover:shadow-[0_0_15px_rgba(217,56,58,0.4)] transition-all duration-200 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Continuar</span>
                  </Link>
                </div>

                {/* Card 2 — Módulo Bloqueado: Linha K */}
                <div className="h-[84px] bg-[#121215]/75 border border-white/[0.04] rounded-xl flex items-center justify-between px-5 hover:border-white/[0.08] transition-all duration-200">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-[#18181B] border border-white/[0.03] flex items-center justify-center shrink-0 text-xl font-medium text-[#71717A] font-serif-jp">
                      か
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-medium text-[#E4E4E7]">
                        Linha K
                      </h3>
                      <p className="text-[13px] text-[#71717A] truncate mt-0.5">
                        Aprenda os caracteres da linha K.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[13px] text-[#71717A] font-medium shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Bloqueado</span>
                  </div>
                </div>

                {/* Card 3 — Módulo Bloqueado: Linha S */}
                <div className="h-[84px] bg-[#121215]/75 border border-white/[0.04] rounded-xl flex items-center justify-between px-5 hover:border-white/[0.08] transition-all duration-200">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-[#18181B] border border-white/[0.03] flex items-center justify-center shrink-0 text-xl font-medium text-[#71717A] font-serif-jp">
                      さ
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-medium text-[#E4E4E7]">
                        Linha S
                      </h3>
                      <p className="text-[13px] text-[#71717A] truncate mt-0.5">
                        Aprenda os caracteres da linha S.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[13px] text-[#71717A] font-medium shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Bloqueado</span>
                  </div>
                </div>

                {/* Card 4 — Módulo Bloqueado: Linha T */}
                <div className="h-[84px] bg-[#121215]/75 border border-white/[0.04] rounded-xl flex items-center justify-between px-5 hover:border-white/[0.08] transition-all duration-200">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-[#18181B] border border-white/[0.03] flex items-center justify-center shrink-0 text-xl font-medium text-[#71717A] font-serif-jp">
                      た
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-medium text-[#E4E4E7]">
                        Linha T
                      </h3>
                      <p className="text-[13px] text-[#71717A] truncate mt-0.5">
                        Aprenda os caracteres da linha T.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[13px] text-[#71717A] font-medium shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Bloqueado</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Acesso rápido aos Speedruns e Desafio Geral da Etapa */}
            <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row gap-3">
              <Link
                href="/stage/hiragana/exercise/speedrun-vogais"
                className="flex-1 p-3.5 rounded-xl bg-[#121215]/60 hover:bg-[#16161a] border border-white/5 hover:border-red-500/30 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-950/40 border border-red-500/20 flex items-center justify-center text-[#D9383A]">
                    <Timer className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-white block">Speedrun das Vogais</span>
                    <span className="text-[11px] text-zinc-400">Teste sua velocidade</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" />
              </Link>

              <Link
                href="/stage/hiragana/challenge/challenge-hiragana"
                className="flex-1 p-3.5 rounded-xl bg-[#121215]/60 hover:bg-[#16161a] border border-white/5 hover:border-red-500/30 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-950/40 border border-red-500/20 flex items-center justify-center text-[#D9383A]">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-white block">Desafio Geral</span>
                    <span className="text-[11px] text-zinc-400">Entre na Leaderboard</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" />
              </Link>
            </div>
          </section>

          {/* ========================================================
              COLUNA DIREITA: Painel "Seu Progresso" e "Seus Recordes" (~270px)
             ======================================================== */}
          <aside className="w-full lg:w-[270px] bg-[#121215]/88 backdrop-blur-md border border-white/5 rounded-2xl p-5 h-fit lg:mt-[170px] shadow-2xl">
            {/* Bloco Superior: Seu Progresso */}
            <div>
              <h3 className="text-[15px] font-semibold text-white tracking-tight">
                Seu Progresso
              </h3>

              {/* Gráfico Donut em SVG */}
              <div className="relative w-[110px] h-[110px] my-5 mx-auto">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  {/* Trilho Circular */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#27272A"
                    strokeWidth="8"
                  />
                  {/* Arco de Progresso em Vermelho #D9383A */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#D9383A"
                    strokeWidth="8"
                    strokeDasharray="251.3"
                    strokeDashoffset={251.3 - (251.3 * progressPercent) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>

                {/* Texto Central do Donut */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[22px] font-bold text-white tracking-tight font-sans">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              {/* Legenda Inferior */}
              <p className="text-[13px] text-[#A1A1AA] text-center font-medium">
                1 / 12 módulos
              </p>
            </div>

            {/* Divisor Horizontal */}
            <div className="border-t border-white/[0.06] my-5" />

            {/* Bloco Inferior: Seus Recordes */}
            <div>
              <h3 className="text-[15px] font-semibold text-white mb-4 tracking-tight">
                Seus Recordes
              </h3>

              {/* 3 Linhas de Estatísticas com Ícones e Valores */}
              <div className="space-y-3.5">
                {/* Linha 1: Melhor tempo */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Timer className="w-5 h-5 text-[#D9383A] shrink-0" strokeWidth={1.75} />
                    <div>
                      <span className="text-xs text-[#A1A1AA] block leading-tight">
                        Melhor tempo
                      </span>
                      <span className="text-[11px] text-[#71717A] block leading-tight mt-0.5">
                        (exercícios)
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-white font-mono shrink-0">
                    {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '12.4s'}
                  </span>
                </div>

                {/* Linha 2: Melhor resultado */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChartNoAxesColumnIncreasing
                      className="w-5 h-5 text-[#D9383A] shrink-0"
                      strokeWidth={1.75}
                    />
                    <div>
                      <span className="text-xs text-[#A1A1AA] block leading-tight">
                        Melhor resultado
                      </span>
                      <span className="text-[11px] text-[#71717A] block leading-tight mt-0.5">
                        (desafio geral)
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-white font-mono shrink-0">
                    {challengeBest ? `${challengeBest.correct_answers} acertos` : '18 acertos'}
                  </span>
                </div>

                {/* Linha 3: Sua posição */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Trophy className="w-5 h-5 text-[#A1A1AA] shrink-0" strokeWidth={1.75} />
                    <div>
                      <span className="text-xs text-[#A1A1AA] block leading-tight">
                        Sua posição
                      </span>
                      <span className="text-[11px] text-[#71717A] block leading-tight mt-0.5">
                        (no geral)
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-white font-mono shrink-0">
                    {userRank}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
