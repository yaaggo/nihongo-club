import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getAllUserStats, getStageChallengeLeaderboard } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import {
  BookOpen,
  Play,
  Timer,
  ChartNoAxesColumnIncreasing,
  Trophy,
} from 'lucide-react';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  // Estatísticas reais do usuário autenticado
  const { exerciseBests, challengeBest } = await getAllUserStats(user.id);
  const challengeLeaderboard = await getStageChallengeLeaderboard('challenge-hiragana');

  // Nome dinâmico: display_name real com fallback para username
  const displayName = user.display_name?.trim() || user.username;

  // Formatação de melhor tempo (ex: 12.4s)
  function formatTime(ms: number) {
    const totalSec = ms / 1000;
    if (totalSec < 60) {
      return `${totalSec.toFixed(1)}s`;
    }
    const min = Math.floor(totalSec / 60);
    const sec = Math.floor(totalSec % 60);
    return `${min}m ${sec}s`;
  }

  // Menor tempo entre os exercícios individuais concluídos
  const recordedTimes = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestSpeedrunMs = recordedTimes.length > 0 ? Math.min(...recordedTimes) : null;

  // Posição real do usuário no ranking geral
  const myRankEntry = challengeLeaderboard.find((entry) => entry.user_id === user.id);
  const userRank = myRankEntry ? `#${myRankEntry.rank_position}` : 'Sem classificação';

  // Progresso real de caracteres dominados no Módulo 1 (Hiragana — Vogais)
  const completedExercisesCount = Object.keys(exerciseBests).length;
  let learnedCount = 0;
  if (completedExercisesCount === 1) learnedCount = 2;
  else if (completedExercisesCount === 2) learnedCount = 4;
  else if (completedExercisesCount >= 3) learnedCount = 5;
  const progressPercent = Math.round((learnedCount / 5) * 100);

  return (
    <div className="relative min-h-screen bg-[#101114] text-[#E8E8E8] overflow-x-hidden">
      {/* 1. Imagem de Fundo Japonesa Noturna Cinematográfica */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0 scale-100"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />

      {/* Camada atmosférica suave que escurece a lateral esquerda para legibilidade dos cards e texto */}
      <div className="fixed inset-0 bg-gradient-to-r from-[#101114]/90 via-[#101114]/65 to-transparent z-0 pointer-events-none" />

      {/* 2. Barra de Navegação Superior */}
      <Navbar user={user} />

      {/* 3. Conteúdo Principal Alinhado à Esquerda */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-14">
        <div className="max-w-[560px]">
          {/* Seção de Boas-Vindas */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2 text-[#92949B] text-[13px] font-normal tracking-wide">
              <span>おかえりなさい</span>
              <span className="inline-block w-8 h-[1px] bg-[#92949B]/60" />
            </div>

            <h1 className="text-3xl sm:text-[40px] font-bold text-[#E8E8E8] leading-tight tracking-tight">
              Bem-vindo de volta,
              <span className="block text-[#B83C45]">{displayName}!</span>
            </h1>

            <p className="text-sm font-normal text-[#92949B] mt-3">
              Continue sua jornada no japonês e supere seus amigos.
            </p>
          </div>

          {/* Card de Continuidade da Aprendizagem */}
          <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[22px] p-5 sm:p-6 mb-3.5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-[16px] bg-[#B83C45]/15 border border-[#B83C45]/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-[#B83C45]" strokeWidth={1.8} />
              </div>
              <div>
                <span className="text-[11px] font-normal text-[#92949B] block">
                  Continuar aprendendo
                </span>
                <h3 className="text-[15px] font-semibold text-[#E8E8E8] tracking-tight mt-0.5">
                  Hiragana — Vogais
                </h3>
                <div className="flex items-center gap-3 mt-2.5">
                  <div className="w-36 sm:w-44 h-1.5 bg-[#292B30] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B83C45] rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-[#92949B]">
                    {learnedCount} / 5
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/stage/hiragana/learn/hiragana-vogais"
              className="h-[42px] px-5 rounded-[14px] bg-[#B83C45] hover:bg-[#C94A52] active:bg-[#9E323A] text-white text-[14px] font-medium transition-colors flex items-center justify-center gap-2 shrink-0 shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Continuar</span>
            </Link>
          </div>

          {/* Cards de Estatísticas em Grade Horizontal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Card 1: Melhor tempo */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[18px] p-4 flex items-center gap-3.5 shadow-md">
              <Timer className="w-6 h-6 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] text-[#92949B] font-medium leading-tight block">
                  Melhor tempo
                </span>
                <span className="text-[10px] text-[#777980] leading-tight block mt-0.5">
                  (exercícios)
                </span>
                <span className="text-[17px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2">
                  {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '--'}
                </span>
              </div>
            </div>

            {/* Card 2: Melhor resultado */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[18px] p-4 flex items-center gap-3.5 shadow-md">
              <ChartNoAxesColumnIncreasing className="w-6 h-6 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] text-[#92949B] font-medium leading-tight block">
                  Melhor resultado
                </span>
                <span className="text-[10px] text-[#777980] leading-tight block mt-0.5">
                  (desafio geral)
                </span>
                <span className="text-[17px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2">
                  {challengeBest ? `${challengeBest.correct_answers} acertos` : '--'}
                </span>
              </div>
            </div>

            {/* Card 3: Sua posição */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[18px] p-4 flex items-center gap-3.5 shadow-md">
              <Trophy className="w-6 h-6 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] text-[#92949B] font-medium leading-tight block">
                  Sua posição
                </span>
                <span className="text-[10px] text-[#777980] leading-tight block mt-0.5">
                  (no geral)
                </span>
                <span className="text-[17px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2 truncate">
                  {userRank}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
