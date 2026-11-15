import { getContent } from '@/lib/content/repository';
import { getCompletedSteps, isModuleUnlocked } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isTeacher } from '@/lib/auth/roles';
import { activeDuel, canDuel } from '@/lib/duels/service';
import { DuelResume } from '@/components/duels/DuelResume';
import { getGlobalRanking } from '@/lib/ranking/service';
import { classify } from '@/lib/ranking/config';
import { RankEmblem } from '@/components/leaderboard/RankEmblem';
import { Navbar } from '@/components/ui/Navbar';
import './dashboard.css';
import {
  BookOpen,
  Play,
  Swords,
  Trophy,
  ChevronRight,
} from 'lucide-react';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const teacher = isTeacher(user);
  const [ranking, duelUnlocked, liveDuel] = await Promise.all([teacher ? null : getGlobalRanking(user.id), canDuel(user), activeDuel(user.id)]);
  const personal = ranking?.personal;
  const { current: rank } = classify(personal?.total_rp ?? 0, personal?.education);
  const displayName = user.display_name?.trim() || user.username;

  const available = teacher ? [] : (await getContent()).MODULES.filter((m) => m.is_available).sort((a,b) => a.order_index - b.order_index);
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

            <h1 className="font-[family-name:var(--font-title)] text-[32px] sm:text-[42px] lg:text-[48px] font-bold text-[#F0E8E2] leading-[1.1] tracking-[-0.5px] animate-up">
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
                  {teacher ? 'Estudos' : currentModule?.title || 'Escolha um módulo'}
                </h3>
                {teacher ? <p className="mt-2 text-xs text-[#c4bfbd]">Todos os módulos publicados estão liberados para professores.</p> : <div className="flex items-center gap-4 mt-3">
                  <div className="w-40 sm:w-52 h-1.5 bg-[#27272A] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#b8383b] to-[#e5484d] rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(217,56,58,0.6)]"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs sm:text-[13px] font-mono text-[#92949B]">
                    {learnedCount} / {steps.length} etapas
                  </span>
                </div>}
              </div>
            </div>

            <Link
              href={currentModule ? `/stage/${currentModule.stage_id}/module/${currentModule.id}` : '/stage/hiragana'}
              className="w-full sm:w-[150px] h-[46px] sm:h-[48px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] text-white text-[14px] sm:text-[15px] font-semibold transition-transform duration-200 flex items-center justify-center gap-2.5 shrink-0 shadow-lg animate-pulse-btn hover:scale-[1.04] relative overflow-hidden"
            >
              <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{teacher ? 'Abrir estudos' : 'Continuar'}</span>
            </Link>
          </div>

          {!teacher && <div className="flex items-center justify-end px-1 mb-6">
            <Link
              href="/stage/hiragana"
              className="text-xs text-[#e5484d] hover:text-[#ff8a8e] transition-colors flex items-center gap-1 font-medium group"
            >
              <span>Ver todos os módulos</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>}

          <div className={`dashboard-competition-cards${teacher ? ' mt-6' : ''}`}>
            <Link href="/leaderboard" className="dashboard-competition-card">
              <Trophy/><span><small>Classificação global</small>{!teacher && <strong>{personal?.rank_position ? '#' + personal.rank_position : '—'}</strong>}<em>Ver ranking <ChevronRight size={13}/></em></span>
            </Link>
            {!teacher && <Link href="/leaderboard" className="dashboard-competition-card dashboard-elo-card">
              <RankEmblem rank={rank}/><span><small>Seu elo</small><strong>{rank.romanized} {rank.division}</strong><em>{(personal?.total_rp ?? 0).toLocaleString('pt-BR')} RP</em></span>
            </Link>}
            {liveDuel ? <DuelResume matchId={liveDuel.id} opponent={liveDuel.opponent} /> : duelUnlocked ? <Link href="/duels" className="dashboard-competition-card dashboard-duels-card">
              <Swords/><span><small>Duelos</small><strong>Entrar na arena</strong><em>Encontrar adversário <ChevronRight size={13}/></em></span>
            </Link> : <button type="button" disabled title="Conclua todas as atividades do primeiro módulo de Hiragana" className="dashboard-competition-card dashboard-duels-card">
              <Swords/><span><small>Duelos</small><strong>Bloqueado</strong><em>Conclua o primeiro módulo</em></span>
            </button>}
          </div>
        </div>
      </main>
    </div>
  );
}
