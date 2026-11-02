import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';
import {
  getUserExerciseBest,
  getExerciseLeaderboard,
  getUserChallengeBest,
  getStageChallengeLeaderboard,
} from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import {
  Clock,
  Flame,
  ArrowRight,
  BookOpen,
  Trophy,
  Play,
  Lock,
  ChevronRight,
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

  const stageModules = MODULES.filter((m) => m.stage_id === stage.id);
  const activeModule = stageModules.find((m) => m.is_available);
  const lockedModules = stageModules.filter((m) => !m.is_available);

  const availableExercises = EXERCISES.filter((e) => e.is_available);
  const challenge = STAGE_CHALLENGES.find((c) => c.stage_id === stage.id);

  const exerciseData = await Promise.all(
    availableExercises.map(async (ex) => {
      const personalBest = await getUserExerciseBest(user.id, ex.id);
      const leaderboard = await getExerciseLeaderboard(ex.id);
      const globalBest = leaderboard.length > 0 ? leaderboard[0] : null;
      return {
        exercise: ex,
        personalBest,
        globalBest,
      };
    })
  );

  let challengePersonalBest = null;
  let challengeGlobalBest = null;
  if (challenge) {
    challengePersonalBest = await getUserChallengeBest(user.id, challenge.id);
    const challengeLeaderboard = await getStageChallengeLeaderboard(challenge.id);
    if (challengeLeaderboard.length > 0) {
      challengeGlobalBest = challengeLeaderboard[0];
    }
  }

  function formatTime(ms: number) {
    return `${(ms / 1000).toFixed(2)}s`;
  }

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F1F0ED]">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Stage Header */}
        <div className="mb-8 pb-6 border-b border-[#292D35]">
          <div className="flex items-center gap-2 text-xs text-[#A1A3AA] mb-2">
            <Link href="/dashboard" className="hover:text-[#F1F0ED] transition-colors">
              Início
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#F1F0ED] font-medium">{stage.title}</span>
          </div>

          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F0ED] tracking-tight">
              {stage.title}
            </h1>
            <span className="font-serif text-xs text-[#B8323C] uppercase tracking-widest hidden sm:inline">
              第一段階
            </span>
          </div>
          <p className="text-sm text-[#A1A3AA] max-w-2xl leading-relaxed mt-1">
            {stage.description}
          </p>
        </div>

        {/* Study Section (Modo Aprender) */}
        {activeModule && (
          <div className="mb-10 bg-[#171A20] border border-[#292D35] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm hover:border-[#B8323C]/40 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#0B0C0F] border border-[#292D35] flex items-center justify-center text-[#B8323C] font-serif font-bold text-xl shadow-inner">
                あ
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] text-[#B8323C] uppercase font-serif tracking-wider">
                    学習モード
                  </span>
                  <span className="text-[10px] text-[#A1A3AA]">• Módulo 1</span>
                </div>
                <h3 className="text-sm font-semibold text-[#F1F0ED]">
                  {activeModule.title}
                </h3>
                <p className="text-xs text-[#A1A3AA] mt-0.5">
                  Estude as 5 vogais com pronúncia e mnemônicas antes de iniciar os testes
                </p>
              </div>
            </div>

            <Link
              href={`/stage/${stage.slug}/learn/${activeModule.id}`}
              className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-[#0B0C0F] hover:bg-[#1E222A] border border-[#292D35] text-xs font-medium text-[#F1F0ED] transition-colors shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#B8323C]" />
              Abrir Flashcards
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Area: EXERCÍCIOS INDIVIDUAIS (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-serif text-[11px] text-[#B8323C] tracking-widest">
                  個別演習
                </span>
                <span className="text-[11px] text-[#A1A3AA]">• Speedrun</span>
              </div>
              <h2 className="text-base font-semibold text-[#F1F0ED] tracking-tight flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#B8323C]" />
                Exercícios Individuais com Recordes de Tempo
              </h2>
              <p className="text-xs text-[#A1A3AA] mt-0.5">
                Complete no menor tempo possível sem cometer nenhum erro para entrar na tabela.
              </p>
            </div>

            <div className="space-y-4">
              {exerciseData.map(({ exercise, personalBest, globalBest }) => (
                <div
                  key={exercise.id}
                  className="bg-[#171A20] border border-[#292D35] rounded-2xl p-5 hover:border-[#B8323C]/40 transition-colors shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#F1F0ED]">
                        {exercise.title}
                      </h3>
                      <p className="text-xs text-[#A1A3AA] mt-1 max-w-md leading-relaxed">
                        {exercise.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/leaderboard?exercise=${exercise.id}`}
                        title="Ver ranking deste exercício"
                        className="p-2.5 rounded-xl bg-[#0B0C0F] border border-[#292D35] text-[#A1A3AA] hover:text-[#F1F0ED] hover:border-[#B8323C]/50 transition-colors"
                      >
                        <Trophy className="w-4 h-4" />
                      </Link>

                      <Link
                        href={`/stage/${stage.slug}/exercise/${exercise.id}`}
                        className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] text-xs font-semibold transition-all shadow-md"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Jogar
                      </Link>
                    </div>
                  </div>

                  {/* Personal & Global Best Badges */}
                  <div className="pt-3 border-t border-[#292D35] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-1.5 text-[#A1A3AA]">
                      <span>Seu recorde:</span>
                      <span className="font-mono font-semibold text-[#F1F0ED]">
                        {personalBest?.duration_ms != null
                          ? formatTime(personalBest.duration_ms)
                          : 'Ainda não jogou'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#A1A3AA]">
                      <span>Recorde global:</span>
                      <span className="font-mono font-medium text-[#B8323C]">
                        {globalBest?.duration_ms != null
                          ? `${formatTime(globalBest.duration_ms)} (@${globalBest.username})`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Area: DESAFIO GERAL DA ETAPA (1 col) */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-serif text-[11px] text-[#B8323C] tracking-widest">
                  総合挑戦
                </span>
                <span className="text-[11px] text-[#A1A3AA]">• 3 Erros</span>
              </div>
              <h2 className="text-base font-semibold text-[#F1F0ED] tracking-tight flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#B8323C]" />
                Desafio Geral da Etapa
              </h2>
              <p className="text-xs text-[#A1A3AA] mt-0.5">
                Sobrevivência: acerte o máximo que conseguir antes de 3 erros.
              </p>
            </div>

            {challenge && (
              <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-5 relative overflow-hidden shadow-sm">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#B8323C]/10 text-[#D15A61] text-[10px] font-semibold mb-2 border border-[#B8323C]/20">
                    Eliminação com 3 erros
                  </div>
                  <h3 className="text-sm font-bold text-[#F1F0ED]">
                    {challenge.title}
                  </h3>
                  <p className="text-xs text-[#A1A3AA] mt-1 leading-relaxed">
                    {challenge.description}
                  </p>
                </div>

                <div className="space-y-2 py-3 border-y border-[#292D35] text-xs mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A3AA]">Seu recorde:</span>
                    <span className="font-semibold text-[#F1F0ED] font-mono">
                      {challengePersonalBest
                        ? `${challengePersonalBest.correct_answers} acertos`
                        : 'Ainda não jogou'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A3AA]">Recorde global:</span>
                    <span className="font-medium text-[#B8323C] font-mono">
                      {challengeGlobalBest
                        ? `${challengeGlobalBest.correct_answers} acertos (@${challengeGlobalBest.username})`
                        : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/leaderboard?challenge=${challenge.id}`}
                    title="Ver ranking deste desafio"
                    className="p-2.5 rounded-xl bg-[#0B0C0F] border border-[#292D35] text-[#A1A3AA] hover:text-[#F1F0ED] hover:border-[#B8323C]/50 transition-colors"
                  >
                    <Trophy className="w-4 h-4" />
                  </Link>

                  <Link
                    href={`/stage/${stage.slug}/challenge/${challenge.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-[#F1F0ED] text-xs font-bold transition-all shadow-md"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Iniciar Desafio
                  </Link>
                </div>
              </div>
            )}

            {/* Locked modules overview */}
            <div className="pt-2">
              <h4 className="text-[11px] font-semibold text-[#A1A3AA] uppercase tracking-wider mb-3">
                Módulos seguintes da etapa
              </h4>
              <div className="space-y-1.5">
                {lockedModules.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0C0F] border border-[#292D35] text-xs text-[#666A73]"
                  >
                    <span>{m.title}</span>
                    <Lock className="w-3 h-3" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
