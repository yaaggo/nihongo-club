import { getContent } from '@/lib/content/repository';
import { getCompletedSteps, isModuleUnlocked } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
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
  ChevronRight,
} from 'lucide-react';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  // Estatísticas reais do usuário autenticado
  const [{ exerciseBests, challengeBest }, challengeLeaderboard] = await Promise.all([
    getAllUserStats(user.id),
    getStageChallengeLeaderboard('challenge-hiragana'),
  ]);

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

  const { MODULES } = await getContent();
  const available = MODULES.filter((m) => m.is_available).sort((a,b) => a.order_index - b.order_index);
  let currentModule = available[0];
  for (const item of available) {
    if (!(await isModuleUnlocked(user.id, item.id))) break;
    currentModule = item;
    if (!(await getCompletedSteps(user.id, item.id)).has('summit')) break;
  }
  const steps = currentModule ? (await getPersistedJourneyConfig(currentModule.id)).steps : [];
  const done = currentModule ? await getCompletedSteps(user.id, currentModule.id) : new Set<string>();
  const learnedCount = steps.filter((s) => done.has(s.key)).length;
  const progressPercent = Math.round(learnedCount / Math.max(1, steps.length) * 100);

  return (
    <div className="relative min-h-screen text-[#E8E8E8] overflow-x-hidden">
<Navbar user={user} />

      {/* 3. Conteúdo Principal Posicionado Harmoniosamente Mais Abaixo com Animação Fluida */}
      <main className="relative z-10 w-full px-6 sm:px-10 lg:px-16 xl:pl-[12vw] xl:pr-8 pt-6 sm:pt-8 lg:pt-10 xl:pt-12 pb-10 animate-page-enter">
        <div className="w-full max-w-[640px] lg:max-w-[680px] xl:max-w-[700px]">
          {/* Seção de Boas-Vindas */}
          <div className="mb-7 sm:mb-8">
            <div className="flex items-center gap-3 mb-4 text-[#E8E8E8]/90 font-normal tracking-wider animate-up">
              <span className="text-base sm:text-[18px] lg:text-[19px]">おかえりなさい</span>
              <span className="inline-block w-7 sm:w-9 h-[2px] bg-[#D9383A]/80 rounded-full" />
            </div>

            <h1 className="text-[30px] sm:text-[42px] lg:text-[46px] font-bold text-[#E8E8E8] leading-[1.08] tracking-tight animate-up">
              Bem-vindo de volta,
              <span className="block text-[#D9383A]">{displayName}!</span>
            </h1>

            <p className="text-[13px] sm:text-[14px] font-normal text-[#92949B] mt-3 animate-up">
              Continue sua jornada no japonês e seja o melhor do papo da madrugada.
            </p>
          </div>

          {/* Card de Continuidade da Aprendizagem - Com degradê translúcido, brilho e animação de hover */}
          <div className="w-full bg-gradient-to-r from-[rgba(60,22,26,.55)] to-[rgba(22,20,22,.82)] backdrop-blur-[10px] border border-white/[0.08] hover:border-[#e5484d]/40 rounded-[18px] p-5 sm:p-5 mb-3 shadow-[0_12px_40px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.05)] hover:-translate-y-1 transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden group animate-up">
            {/* Faixa Vermelha Luminosa na Borda Esquerda */}
            <div className="w-[6px] h-full absolute left-0 top-0 bottom-0 bg-gradient-to-b from-[#e5484d] to-[#a02a2e] shadow-[0_0_16px_rgba(229,72,77,.7)]" />

            <div className="flex items-center gap-5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[12px] bg-gradient-to-br from-[#37333a] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#D9383A]" strokeWidth={1.8} />
              </div>
              <div>
                <span className="text-[11px] sm:text-[12px] font-normal text-[#92949B] block">
                  Continuar aprendendo
                </span>
                <h3 className="text-[15px] sm:text-[16px] font-semibold text-[#E8E8E8] tracking-tight mt-0.5 group-hover:text-red-200 transition-colors">
                  {currentModule?.title || 'Escolha um módulo'}
                </h3>
                <div className="flex items-center gap-4 mt-3">
                  <div className="w-40 sm:w-52 h-1.5 bg-[#27272A] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#b8383b] to-[#e5484d] rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(217,56,58,0.6)]"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs sm:text-[13px] font-mono text-[#92949B]">
                    {learnedCount} / {steps.length} etapas
                  </span>
                </div>
              </div>
            </div>

            <Link
              href={currentModule ? `/stage/${currentModule.stage_id}/module/${currentModule.id}` : '/stage/hiragana'}
              className="w-full sm:w-[150px] h-[46px] sm:h-[48px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-white text-[14px] sm:text-[15px] font-semibold transition-transform duration-200 flex items-center justify-center gap-2.5 shrink-0 shadow-lg animate-pulse-btn hover:scale-[1.04] relative overflow-hidden"
            >
              <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Continuar</span>
            </Link>
          </div>

          <div className="flex items-center justify-between px-1 mb-6">
            <span className="text-xs text-[#8e898a]">Módulos Disponíveis: Vogais & Linha K</span>
            <Link
              href="/stage/hiragana"
              className="text-xs text-[#e5484d] hover:text-[#ff8a8e] transition-colors flex items-center gap-1 font-medium group"
            >
              <span>Ver todos os módulos</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {/* Cards de Estatísticas em Grade Horizontal com Degradê, Brilho e Hover */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3">
            {/* Card 1: Melhor tempo */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[18px] p-4 sm:p-4 flex items-center gap-3 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[92px] sm:min-h-[98px]">
              <Timer className="w-6 h-6 sm:w-6 sm:h-6 text-[#D9383A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] sm:text-[12px] text-[#92949B] font-medium leading-tight block">
                  Melhor tempo
                </span>
                <span className="text-[10px] sm:text-[11px] text-[#71717A] leading-tight block mt-0.5">
                  (exercícios)
                </span>
                <span className="text-[17px] sm:text-[18px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2">
                  {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '--'}
                </span>
              </div>
            </div>

            {/* Card 2: Melhor resultado */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[18px] p-4 sm:p-4 flex items-center gap-3 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[92px] sm:min-h-[98px]">
              <ChartNoAxesColumnIncreasing className="w-6 h-6 sm:w-6 sm:h-6 text-[#D9383A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] sm:text-[12px] text-[#92949B] font-medium leading-tight block">
                  Melhor resultado
                </span>
                <span className="text-[10px] sm:text-[11px] text-[#71717A] leading-tight block mt-0.5">
                  (desafio geral)
                </span>
                <span className="text-[17px] sm:text-[18px] font-bold text-[#E8E8E8] font-mono leading-none block mt-2">
                  {challengeBest ? `${challengeBest.correct_answers} acertos` : '--'}
                </span>
              </div>
            </div>

            {/* Card 3: Sua posição */}
            <div className="bg-gradient-to-b from-[#18181c]/90 to-[#121215]/85 backdrop-blur-md border border-white/[0.07] hover:border-white/[0.14] rounded-[18px] p-4 sm:p-4 flex items-center gap-3 shadow-xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(217,56,58,0.08)] hover:-translate-y-0.5 transition-all duration-300 min-h-[92px] sm:min-h-[98px]">
              <Trophy className="w-6 h-6 sm:w-6 sm:h-6 text-[#A1A1AA] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <span className="text-[12px] sm:text-[12px] text-[#92949B] font-medium leading-tight block">
                  Sua posição
                </span>
                <span className="text-[10px] sm:text-[11px] text-[#71717A] leading-tight block mt-0.5">
                  (no geral)
                </span>
                <span
                  className={`leading-tight block mt-2 text-[#E8E8E8] ${
                    userRank === 'Sem classificação'
                      ? 'text-[12px] sm:text-[13px] font-medium tracking-tight'
                      : 'text-[17px] sm:text-[18px] font-bold font-mono'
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
