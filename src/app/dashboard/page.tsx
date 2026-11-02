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

      {/* 3. Conteúdo Principal Alinhado à Esquerda (~13% da viewport) */}
      <main className="relative z-10 w-full max-w-[1600px] mx-auto px-6 sm:px-12 lg:px-16 xl:px-24 pt-12 sm:pt-16 lg:pt-20 pb-16">
        <div className="w-full max-w-[730px]">
          {/* Seção de Boas-Vindas */}
          <div className="mb-10 sm:mb-12">
            <div className="flex items-center gap-2.5 mb-3 text-[#92949B] text-sm sm:text-[15px] font-normal tracking-wide">
              <span>おかえりなさい</span>
              <span className="inline-block w-10 h-[1px] bg-[#92949B]/60" />
            </div>

            <h1 className="text-4xl sm:text-[52px] lg:text-[56px] font-bold text-[#E8E8E8] leading-[1.08] tracking-tight">
              Bem-vindo de volta,
              <span className="block text-[#B83C45]">{displayName}!</span>
            </h1>

            <p className="text-[15px] sm:text-[16px] font-normal text-[#92949B] mt-4">
              Continue sua jornada no japonês e seja o melhor do papo da madrugada.
            </p>
          </div>

          {/* Card de Continuidade da Aprendizagem */}
          <div className="w-full max-w-[730px] bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[24px] p-6 sm:p-7 mb-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[20px] bg-[#B83C45]/15 border border-[#B83C45]/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 text-[#B83C45]" strokeWidth={1.8} />
              </div>
              <div>
                <span className="text-[12px] sm:text-[13px] font-normal text-[#92949B] block">
                  Continuar aprendendo
                </span>
                <h3 className="text-base sm:text-[18px] font-semibold text-[#E8E8E8] tracking-tight mt-0.5">
                  Hiragana — Vogais
                </h3>
                <div className="flex items-center gap-4 mt-3">
                  <div className="w-44 sm:w-60 h-2 bg-[#292B30] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B83C45] rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs sm:text-[13px] font-mono text-[#92949B]">
                    {learnedCount} / 5
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/stage/hiragana/learn/hiragana-vogais"
              className="w-full sm:w-[178px] h-[52px] sm:h-[58px] rounded-[18px] bg-[#B83C45] hover:bg-[#C94A52] active:bg-[#9E323A] text-white text-[15px] sm:text-[16px] font-semibold transition-colors flex items-center justify-center gap-2.5 shrink-0 shadow-md"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar</span>
            </Link>
          </div>

          {/* Cards de Estatísticas em Grade Horizontal */}
          <div className="w-full max-w-[730px] grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            {/* Card 1: Melhor tempo */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-md min-h-[114px] sm:min-h-[122px]">
              <Timer className="w-7 h-7 sm:w-8 sm:h-8 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Melhor tempo
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#777980] leading-tight block mt-0.5">
                  (exercícios)
                </span>
                <span className="text-[20px] sm:text-[22px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2.5">
                  {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '--'}
                </span>
              </div>
            </div>

            {/* Card 2: Melhor resultado */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-md min-h-[114px] sm:min-h-[122px]">
              <ChartNoAxesColumnIncreasing className="w-7 h-7 sm:w-8 sm:h-8 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Melhor resultado
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#777980] leading-tight block mt-0.5">
                  (desafio geral)
                </span>
                <span className="text-[20px] sm:text-[22px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2.5">
                  {challengeBest ? `${challengeBest.correct_answers} acertos` : '--'}
                </span>
              </div>
            </div>

            {/* Card 3: Sua posição */}
            <div className="bg-[#151619]/90 backdrop-blur-md border border-[#292B30] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-md min-h-[114px] sm:min-h-[122px]">
              <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-[#92949B] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Sua posição
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#777980] leading-tight block mt-0.5">
                  (no geral)
                </span>
                <span
                  className={`leading-tight block mt-2.5 text-[#E8E8E8] ${
                    userRank === 'Sem classificação'
                      ? 'text-[14px] sm:text-[15px] font-medium tracking-tight'
                      : 'text-[20px] sm:text-[22px] font-bold font-mono'
                  }`}
                >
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
