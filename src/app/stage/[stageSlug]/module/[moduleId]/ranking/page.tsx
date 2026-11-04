import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronLeft, Play, Trophy } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { learningTitle } from '@/lib/content/presentation';
import { getExerciseLeaderboard, getStageChallengeLeaderboard } from '@/lib/db';
import { supabase } from '@/lib/db/client';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { Navbar } from '@/components/ui/Navbar';
import { LeaderboardTable, type LeaderboardRow } from '@/components/leaderboard/LeaderboardTable';

export default async function ModuleRankingPage({ params, searchParams }: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
  searchParams: Promise<{ exercise?: string }>;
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
  return <div className="min-h-screen text-[#E8E8E8]">
    <Navbar user={user}/>
    <main className="max-w-4xl mx-auto px-4 py-6 sm:py-10">
      <Link href={`/stage/${stage.slug}/module/${moduleItem.id}`} className="inline-flex items-center gap-1 text-sm text-[#a09b9b] hover:text-white"><ChevronLeft size={16}/>Voltar à jornada</Link>
      <div className="flex flex-wrap items-center justify-between gap-4 my-6">
        <div><p className="text-sm text-[#a09b9b]">{stage.title}</p><h1 className="text-3xl font-semibold flex items-center gap-3 mt-1"><Trophy className="text-[#e5484d]"/>{moduleItem.title}</h1></div>
        {(exercise || challenge) && <Link href={exercise ? `/stage/${stage.slug}/exercise/${exercise.id}` : `/stage/${stage.slug}/challenge/${challenge!.id}`} className="inline-flex items-center gap-2 rounded-xl bg-[#b8323c] px-4 py-3 text-sm font-semibold hover:bg-[#cf3d48]"><Play size={16}/>Fazer atividade</Link>}
      </div>
      <nav aria-label="Rankings do módulo" className="flex flex-wrap gap-2 mb-6">
        {challenge && <Link href={baseHref} aria-current={!exercise ? 'page' : undefined} className={`rounded-lg px-3 py-2 text-sm border ${!exercise ? 'bg-[#b8323c] border-[#b8323c]' : 'border-white/10 hover:bg-white/5'}`}>Modo Tempo · 60s</Link>}
        {exercises.map((item) => <Link key={item.id} href={moduleRankingHref(stage.slug, moduleItem.id, item.id)} aria-current={exercise?.id === item.id ? 'page' : undefined} className={`rounded-lg px-3 py-2 text-sm border ${exercise?.id === item.id ? 'bg-[#b8323c] border-[#b8323c]' : 'border-white/10 hover:bg-white/5'}`}>{learningTitle(item.title)}</Link>)}
      </nav>
      {!supabase && process.env.NODE_ENV !== 'production' && <p className="text-xs text-[#b5b0ae] mb-4">Ambiente local · participantes de demonstração identificados como “Demo”.</p>}
      {exercise || challenge ? <LeaderboardTable currentUserId={user.id} title={exercise ? learningTitle(exercise.title) : 'Modo Tempo'} type={exercise ? 'speedrun' : 'challenge'} rows={rows} subtitle={exercise ? 'Melhor tentativa de cada participante. Menor tempo com 100% de acerto; empate pela conclusão mais antiga.' : 'Mais acertos em até 60 segundos. Desempate por menor tempo e, depois, pela conclusão mais antiga.'}/> : <p className="text-[#a09b9b]">O Modo Tempo ainda não está disponível neste módulo. Escolha uma atividade acima.</p>}
    </main>
  </div>;
}
