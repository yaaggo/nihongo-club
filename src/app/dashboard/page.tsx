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
      {/* 1. Imagem de Fundo Japonesa Noturna Cinematográfica (2K Nítida) */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />
      {/* Camada sutil para escurecer bem levemente o fundo globalmente */}
      <div className="fixed inset-0 bg-[#07080a]/35 pointer-events-none z-0" />

      {/* 2. Barra de Navegação Superior com Barra Gradiente */}
      <Navbar user={user} />

      {/* 3. Conteúdo Principal Posicionado Harmoniosamente Mais Abaixo com Animação Fluida */}
      <main className="relative z-10 w-full px-6 sm:px-12 lg:px-20 xl:pl-[12.5vw] xl:pr-8 pt-16 sm:pt-24 lg:pt-32 xl:pt-36 pb-20 animate-page-enter">
        <div className="w-full max-w-[760px] lg:max-w-[800px] xl:max-w-[840px]">
          {/* Seção de Boas-Vindas */}
          <div className="mb-10 sm:mb-12">
            <div className="flex items-center gap-3 mb-4 text-[#E8E8E8]/90 font-normal tracking-wider">
              <span className="text-lg sm:text-[22px] lg:text-[24px]">おかえりなさい</span>
              <span className="inline-block w-8 sm:w-11 h-[2px] bg-[#D9383A]/80 rounded-full" />
            </div>

            <h1 className="text-4xl sm:text-[52px] lg:text-[58px] font-bold text-[#E8E8E8] leading-[1.08] tracking-tight">
              Bem-vindo de volta,
              <span className="block text-[#D9383A]">{displayName}!</span>
            </h1>

            <p className="text-[15px] sm:text-[16px] font-normal text-[#92949B] mt-4">
              Continue sua jornada no japonês e seja o melhor do papo da madrugada.
            </p>
          </div>

          {/* Card de Continuidade da Aprendizagem - Com degradê translúcido, brilho e animação de hover */}
          <div className="w-full bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[24px] p-6 sm:p-7 mb-4 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_24px_rgba(217,56,58,0.1)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[20px] bg-[#D9383A]/15 border border-[#D9383A]/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 text-[#D9383A]" strokeWidth={1.8} />
              </div>
              <div>
                <span className="text-[12px] sm:text-[13px] font-normal text-[#92949B] block">
                  Continuar aprendendo
                </span>
                <h3 className="text-base sm:text-[18px] font-semibold text-[#E8E8E8] tracking-tight mt-0.5">
                  Hiragana — Vogais
                </h3>
                <div className="flex items-center gap-4 mt-3">
                  <div className="w-44 sm:w-60 h-2 bg-[#27272A] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D9383A] rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(217,56,58,0.6)]"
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
              className="w-full sm:w-[178px] h-[52px] sm:h-[58px] rounded-[18px] bg-[#C83A3A] hover:bg-[#DC2626] active:bg-[#A82828] text-white text-[15px] sm:text-[16px] font-semibold transition-all duration-200 flex items-center justify-center gap-2.5 shrink-0 shadow-md hover:shadow-[0_0_18px_rgba(217,56,58,0.45)] hover:scale-[1.02]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar</span>
            </Link>
          </div>

          {/* Cards de Estatísticas em Grade Horizontal com Degradê, Brilho e Hover */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            {/* Card 1: Melhor tempo */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[114px] sm:min-h-[122px]">
              <Timer className="w-7 h-7 sm:w-8 sm:h-8 text-[#D9383A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Melhor tempo
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#71717A] leading-tight block mt-0.5">
                  (exercícios)
                </span>
                <span className="text-[20px] sm:text-[22px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2.5">
                  {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '--'}
                </span>
              </div>
            </div>

            {/* Card 2: Melhor resultado */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[114px] sm:min-h-[122px]">
              <ChartNoAxesColumnIncreasing className="w-7 h-7 sm:w-8 sm:h-8 text-[#D9383A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Melhor resultado
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#71717A] leading-tight block mt-0.5">
                  (desafio geral)
                </span>
                <span className="text-[20px] sm:text-[22px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2.5">
                  {challengeBest ? `${challengeBest.correct_answers} acertos` : '--'}
                </span>
              </div>
            </div>

            {/* Card 3: Sua posição */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[22px] p-5 sm:p-6 flex items-center gap-4 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[114px] sm:min-h-[122px]">
              <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-[#A1A1AA] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] sm:text-[14px] text-[#92949B] font-medium leading-tight block">
                  Sua posição
                </span>
                <span className="text-[11px] sm:text-[12px] text-[#71717A] leading-tight block mt-0.5">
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
