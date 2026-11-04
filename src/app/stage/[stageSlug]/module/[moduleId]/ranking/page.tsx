import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { learningTitle } from '@/lib/content/presentation';
import { getExerciseLeaderboard, getStageChallengeLeaderboard } from '@/lib/db';
import { supabase } from '@/lib/db/client';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { Navbar } from '@/components/ui/Navbar';
import type { LeaderboardRow } from '@/components/leaderboard/LeaderboardTable';
import { ModuleRanking, type ModuleRankingKind } from '@/components/leaderboard/ModuleRanking';

function rankingExerciseTitle(exercise: { exercise_type?: string; title: string }): string {
  if (exercise.exercise_type === 'char_to_romaji') return 'Romaji';
  if (exercise.exercise_type === 'romaji_to_char') return 'Reconhecimento';
  if (exercise.exercise_type === 'word') return 'Palavras';
  if (exercise.exercise_type === 'mixed') return 'Desafio final';
  return learningTitle(exercise.title);
}

function exerciseRankingKind(exercise_type?: string): ModuleRankingKind {
  if (exercise_type === 'char_to_romaji') return 'romaji';
  if (exercise_type === 'romaji_to_char') return 'recognition';
  if (exercise_type === 'word') return 'word';
  if (exercise_type === 'mixed') return 'final';
  return 'recognition';
}

export default async function ModuleRankingPage({ params, searchParams }: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
  searchParams: Promise<{ exercise?: string; page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const [{ stageSlug, moduleId }, query, content] = await Promise.all([params, searchParams, getContent()]);
  const stage = content.STAGES.find((s) => s.slug === stageSlug && s.is_available);
  const moduleItem = content.MODULES.find((m) => m.id === moduleId && m.stage_id === stage?.id && m.is_available);
  if (!stage || !moduleItem) notFound();
  const exercises = content.EXERCISES.filter((e) => e.module_id === moduleItem.id && e.is_available).sort((a, b) => a.order_index - b.order_index);
  const challenge = moduleTimedChallenge(moduleItem, content.STAGE_CHALLENGES);
  const exercise = query.exercise ? exercises.find((e) => e.id === query.exercise) : undefined;
  if (query.exercise && !exercise) notFound();
  const baseHref = moduleRankingHref(stage.slug, moduleItem.id);
  let rows: LeaderboardRow[] = [];
  if (exercise) {
    rows = (await getExerciseLeaderboard(exercise.id)).map((entry) => ({
      userId: entry.user_id, username: entry.username, displayName: entry.display_name,
      avatarUrl: entry.avatar_url, rankPosition: entry.rank_position,
      primaryValue: `${(entry.duration_ms / 1000).toFixed(2)}s`, secondaryValue: 'Sem erros',
    }));
  } else if (challenge) {
    rows = (await getStageChallengeLeaderboard(challenge.id)).map((entry) => ({
      userId: entry.user_id, username: entry.username, displayName: entry.display_name,
      avatarUrl: entry.avatar_url, rankPosition: entry.rank_position,
      primaryValue: `${entry.correct_answers} acertos`, secondaryValue: `${(entry.duration_ms / 1000).toFixed(2)}s`,
    }));
  }
  rows = rows.filter((row) => !['admin','adm'].includes(row.username.toLowerCase()));
  let rewardsEnabled = false;
  let reward = 0;
  if (exercise && supabase) {
    const { data, error } = await supabase.from('rp_record_boards').select('enabled,reward').eq('exercise_id',exercise.id).maybeSingle();
    if (error) throw new Error(`Não foi possível carregar as regras deste ranking: ${error.message}`);
    rewardsEnabled = data?.enabled ?? false;
    reward = data?.reward ?? 0;
  }
  const page = /^\d+$/.test(query.page ?? '') ? Math.max(1,Math.min(100000,Number(query.page))) : 1;
  return <div className="ranking-page text-[#E8E8E8]">
    <Navbar user={user}/>
    <ModuleRanking
      moduleTitle={moduleItem.title} stageTitle={stage.title} journeyHref={`/stage/${stage.slug}/module/${moduleItem.id}`}
      title={exercise ? rankingExerciseTitle(exercise) : 'Modo Tempo'}
      playHref={exercise ? `/stage/${stage.slug}/exercise/${exercise.id}` : challenge ? `/stage/${stage.slug}/challenge/${challenge.id}` : undefined}
      options={[
        ...(challenge ? [{ id: challenge.id, title: 'Modo Tempo', href: baseHref, timed: true, selected: !exercise, kind: 'timed' as const }] : []),
        ...exercises.map((item) => ({
          id: item.id,
          title: rankingExerciseTitle(item),
          href: moduleRankingHref(stage.slug, moduleItem.id, item.id),
          timed: false,
          selected: exercise?.id === item.id,
          kind: exerciseRankingKind(item.exercise_type),
        })),
      ]}
      rows={rows} currentUserId={user.id} timed={!exercise} page={page}
      pageHref={moduleRankingHref(stage.slug,moduleItem.id,exercise?.id)} reward={reward} rewardsEnabled={rewardsEnabled}
    />
  </div>;
}
