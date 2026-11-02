import { redirect } from 'next/navigation';
import Link from 'next/link';

import { getCurrentUser } from '@/lib/auth/get-user';
import { EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';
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
    tableSubtitle = 'Competição de sobrevivência: quem acumula mais acertos antes de 3 erros';
    tableRows = data.map((entry) => ({
      userId: entry.user_id,
      username: entry.username,
      displayName: entry.display_name,
      avatarUrl: entry.avatar_url,
      rankPosition: entry.rank_position,
      primaryValue: `${entry.correct_answers} acertos`,
      secondaryValue: `${formatTime(entry.duration_ms)} • 3 erros`,
    }));
  } else {
    const data = await getExerciseLeaderboard(activeExercise.id);
    tableTitle = activeExercise.title;
    tableSubtitle = 'Speedrun individual: menor tempo oficial registrado pelo servidor';
    tableRows = data.map((entry) => ({
      userId: entry.user_id,
      username: entry.username,
      displayName: entry.display_name,
      avatarUrl: entry.avatar_url,
      rankPosition: entry.rank_position,
      primaryValue: formatTime(entry.duration_ms),
      secondaryValue: `${entry.incorrect_answers} ${entry.incorrect_answers === 1 ? 'erro' : 'erros'}`,
    }));
  }

  return (
    <div className="min-h-screen bg-[#101114] text-[#F1F1F1]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#F1F1F1] tracking-tight flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#A78BFA]" />
            Leaderboards Globais
          </h1>
          <p className="text-xs text-[#9297A1] mt-1">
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
                    ? 'bg-[#A78BFA] text-[#101114] font-semibold'
                    : 'bg-[#191B20] text-[#9297A1] hover:text-[#F1F1F1] border border-[#2B2F38]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${isSelected ? 'text-[#101114]' : 'text-[#A78BFA]'}`} />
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
                    ? 'bg-[#A78BFA] text-[#101114] font-semibold'
                    : 'bg-[#191B20] text-[#9297A1] hover:text-[#F1F1F1] border border-[#2B2F38]'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${isSelected ? 'text-[#101114]' : 'text-[#A78BFA]'}`} />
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
