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
  Zap,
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

  // Fetch exercises and their personal & global records
  const stageModules = MODULES.filter((m) => m.stage_id === stage.id);
  const activeModule = stageModules.find((m) => m.is_available);
  const lockedModules = stageModules.filter((m) => !m.is_available);

  const availableExercises = EXERCISES.filter((e) => e.is_available);
  const challenge = STAGE_CHALLENGES.find((c) => c.stage_id === stage.id);

  // Load records for each exercise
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

  // Load challenge records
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
    <div className="min-h-screen bg-[#101114] text-[#F1F1F1]">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Stage Header */}
        <div className="mb-8 pb-6 border-b border-[#22252B]">
          <div className="flex items-center gap-2 text-xs text-[#9297A1] mb-2">
            <Link href="/dashboard" className="hover:text-[#F1F1F1] transition-colors">
              Dashboard
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#F1F1F1] font-medium">{stage.title}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F1F1] tracking-tight mb-2">
            {stage.title}
          </h1>
          <p className="text-sm text-[#9297A1] max-w-2xl leading-relaxed">
            {stage.description}
          </p>
        </div>

        {/* Study Section (Modo Aprender) */}
        {activeModule && (
          <div className="mb-10 bg-[#191B20] border border-[#2B2F38] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-[#101114] border border-[#2B2F38] flex items-center justify-center text-[#A78BFA] font-bold text-lg">
                あ
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F1F1]">
                  {activeModule.title}
                </h3>
                <p className="text-xs text-[#9297A1]">
                  Estude as 5 vogais com pronúncia e mnemônicas antes de correr contra o tempo
                </p>
              </div>
            </div>

            <Link
              href={`/stage/${stage.slug}/learn/${activeModule.id}`}
              className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-[#101114] hover:bg-[#22252B] border border-[#2B2F38] text-xs font-medium text-[#F1F1F1] transition-colors shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#A78BFA]" />
              Abrir Flashcards
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Area: EXERCÍCIOS INDIVIDUAIS (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-[#F1F1F1] tracking-tight flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#A78BFA]" />
                Exercícios Individuais (Speedrun)
              </h2>
              <p className="text-xs text-[#9297A1] mt-0.5">
                Responda sem erros no menor tempo possível. Cada exercício possui sua própria leaderboard.
              </p>
            </div>

            <div className="space-y-4">
              {exerciseData.map(({ exercise, personalBest, globalBest }) => (
                <div
                  key={exercise.id}
                  className="bg-[#191B20] border border-[#2B2F38] rounded-xl p-5 hover:border-[#A78BFA]/30 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#F1F1F1]">
                        {exercise.title}
                      </h3>
                      <p className="text-xs text-[#9297A1] mt-1 max-w-md">
                        {exercise.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/leaderboard?exercise=${exercise.id}`}
                        title="Ver ranking deste exercício"
                        className="p-2 rounded-lg bg-[#101114] border border-[#2B2F38] text-[#9297A1] hover:text-[#F1F1F1] hover:border-[#A78BFA]/50 transition-colors"
                      >
                        <Trophy className="w-4 h-4" />
                      </Link>

                      <Link
                        href={`/stage/${stage.slug}/exercise/${exercise.id}`}
                        className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-[#A78BFA] hover:bg-[#906ffa] text-[#101114] text-xs font-semibold transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Jogar
                      </Link>
                    </div>
                  </div>

                  {/* Personal & Global Best Badges */}
                  <div className="pt-3 border-t border-[#22252B] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-1.5 text-[#9297A1]">
                      <span>Seu recorde:</span>
                      <span className="font-mono font-semibold text-[#F1F1F1]">
                        {personalBest?.duration_ms != null
                          ? formatTime(personalBest.duration_ms)
                          : 'Ainda não jogou'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#9297A1]">
                      <span>Recorde global:</span>
                      <span className="font-mono font-medium text-[#A78BFA]">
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
              <h2 className="text-base font-semibold text-[#F1F1F1] tracking-tight flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#A78BFA]" />
                Desafio da Etapa (3 Erros)
              </h2>
              <p className="text-xs text-[#9297A1] mt-0.5">
                Sobrevivência: acerte o máximo que conseguir antes de 3 erros.
              </p>
            </div>

            {challenge && (
              <div className="bg-[#191B20] border border-[#2B2F38] rounded-xl p-5 relative overflow-hidden">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#EF4444]/10 text-[#EF4444] text-[10px] font-semibold mb-2">
                    Eliminação com 3 erros
                  </div>
                  <h3 className="text-sm font-bold text-[#F1F1F1]">
                    {challenge.title}
                  </h3>
                  <p className="text-xs text-[#9297A1] mt-1 leading-relaxed">
                    {challenge.description}
                  </p>
                </div>

                <div className="space-y-2 py-3 border-y border-[#22252B] text-xs mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9297A1]">Seu recorde:</span>
                    <span className="font-semibold text-[#F1F1F1] font-mono">
                      {challengePersonalBest
                        ? `${challengePersonalBest.correct_answers} acertos`
                        : 'Ainda não jogou'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#9297A1]">Recorde global:</span>
                    <span className="font-medium text-[#A78BFA] font-mono">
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
                    className="p-2.5 rounded-lg bg-[#101114] border border-[#2B2F38] text-[#9297A1] hover:text-[#F1F1F1] hover:border-[#A78BFA]/50 transition-colors"
                  >
                    <Trophy className="w-4 h-4" />
                  </Link>

                  <Link
                    href={`/stage/${stage.slug}/challenge/${challenge.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#A78BFA] hover:bg-[#906ffa] text-[#101114] text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Iniciar Desafio
                  </Link>
                </div>
              </div>
            )}

            {/* Locked modules overview */}
            <div className="pt-2">
              <h4 className="text-xs font-semibold text-[#9297A1] uppercase tracking-wider mb-3">
                Módulos seguintes da etapa
              </h4>
              <div className="space-y-1.5">
                {lockedModules.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#101114] border border-[#22252B] text-xs text-[#9297A1]/60"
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
