import { redirect } from 'next/navigation';
import Link from 'next/link';

import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getExerciseLeaderboard, getStageChallengeLeaderboard } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import { LeaderboardTable, LeaderboardRow } from '@/components/leaderboard/LeaderboardTable';
import { Trophy, Clock, Flame } from 'lucide-react';

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ exercise?: string; challenge?: string }>;
}) {
  const user = await getCurrentUser();
  const { EXERCISES, STAGE_CHALLENGES } = await getContent();
  if (!user) {
    redirect('/login');
  }

  const { exercise: selectedExId, challenge: selectedChId } = await searchParams;

  // Default selection is Stage Challenge or first exercise
  let activeTab: 'challenge' | 'exercise' = 'challenge';
  let activeChallenge = STAGE_CHALLENGES[0];
  let activeExercise = EXERCISES[0];

  if (selectedExId) {
    const found = EXERCISES.find((e) => e.id === selectedExId);
    if (found) {
      activeTab = 'exercise';
      activeExercise = found;
    }
  } else if (selectedChId) {
    const found = STAGE_CHALLENGES.find((c) => c.id === selectedChId);
    if (found) {
      activeTab = 'challenge';
      activeChallenge = found;
    }
  }

  function formatTime(ms: number) {
    return `${(ms / 1000).toFixed(2)}s`;
  }

  let tableRows: LeaderboardRow[] = [];
  let tableTitle = '';
  let tableSubtitle = '';

  if (activeTab === 'challenge') {
    const data = await getStageChallengeLeaderboard(activeChallenge.id);
    tableTitle = activeChallenge.title;
    const timed = activeChallenge.time_limit_ms != null;
    tableSubtitle = timed
      ? `Modo Tempo: quem acerta mais em ${activeChallenge.time_limit_ms! / 1000} segundos sem errar (o primeiro erro encerra a partida)`
      : `Competição de sobrevivência: quem acumula mais acertos antes de ${activeChallenge.max_errors} erros`;
    tableRows = data.map((entry) => ({
      userId: entry.user_id,
      username: entry.username,
      displayName: entry.display_name,
      avatarUrl: entry.avatar_url,
      rankPosition: entry.rank_position,
      primaryValue: `${entry.correct_answers} acertos`,
      secondaryValue: `${formatTime(entry.duration_ms)} • ${activeChallenge.max_errors === 1 ? 'sem erros' : `${activeChallenge.max_errors} erros`}`,
    }));
  } else {
    const data = await getExerciseLeaderboard(activeExercise.id);
    tableTitle = activeExercise.title;
    tableSubtitle = 'Speedrun individual: menor tempo oficial com 100% de acerto (apenas tentativas sem erros entram no ranking)';
    tableRows = data.map((entry) => ({
      userId: entry.user_id,
      username: entry.username,
      displayName: entry.display_name,
      avatarUrl: entry.avatar_url,
      rankPosition: entry.rank_position,
      primaryValue: formatTime(entry.duration_ms),
      secondaryValue: '100% precisão • 0 erros',
    }));
  }

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-serif font-bold text-[#E8E8E8] tracking-tight flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#B83C45]" />
            Leaderboards Globais
          </h1>
          <p className="text-xs text-[#777980] mt-1">
            Recordes reais registrados entre você e seus amigos. Sem bots, sem dados fictícios.
          </p>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {STAGE_CHALLENGES.map((ch) => {
            const isSelected = activeTab === 'challenge' && activeChallenge.id === ch.id;
            return (
              <Link
                key={ch.id}
                href={`/leaderboard?challenge=${ch.id}`}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#B83C45] text-[#E8E8E8] font-semibold'
                    : 'bg-[#151619] text-[#777980] hover:text-[#E8E8E8] border border-[#292B30]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${isSelected ? 'text-[#E8E8E8]' : 'text-[#B83C45]'}`} />
                {ch.title}
              </Link>
            );
          })}

          {EXERCISES.map((ex) => {
            const isSelected = activeTab === 'exercise' && activeExercise.id === ex.id;
            return (
              <Link
                key={ex.id}
                href={`/leaderboard?exercise=${ex.id}`}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#B83C45] text-[#E8E8E8] font-semibold'
                    : 'bg-[#151619] text-[#777980] hover:text-[#E8E8E8] border border-[#292B30]'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${isSelected ? 'text-[#E8E8E8]' : 'text-[#B83C45]'}`} />
                {ex.title}
              </Link>
            );
          })}
        </div>

        {/* Leaderboard Table View */}
        <LeaderboardTable
          currentUserId={user.id}
          title={tableTitle}
          subtitle={tableSubtitle}
          type={activeTab === 'challenge' ? 'challenge' : 'speedrun'}
          rows={tableRows}
        />
      </main>
    </div>
  );
}
