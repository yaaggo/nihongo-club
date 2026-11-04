import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { Navbar } from '@/components/ui/Navbar';
import { GlobalRanking } from '@/components/leaderboard/GlobalRanking';
import { getGlobalRanking, rankingPage, type RankingSnapshot } from '@/lib/ranking/service';

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ exercise?: string; challenge?: string; page?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const query = await searchParams;
  const content = await getContent();
  // Keep existing result-screen links directed to their own module.
  if (query.exercise || query.challenge) {
    const exercise = content.EXERCISES.find((e) => e.id === query.exercise);
    const moduleItem = content.MODULES.find((m) => m.id === exercise?.module_id || (query.challenge && moduleTimedChallenge(m, content.STAGE_CHALLENGES)?.id === query.challenge));
    const stage = content.STAGES.find((s) => s.id === moduleItem?.stage_id);
    if (moduleItem && stage) redirect(moduleRankingHref(stage.slug, moduleItem.id, exercise?.id));
  }
  let snapshot: RankingSnapshot = { entries: [], personal: null, total: 0, page: rankingPage(query.page) };
  let unavailable = false;
  try { snapshot = await getGlobalRanking(user.id, rankingPage(query.page)); }
  catch (error) { console.error('Global ranking unavailable:', error); unavailable = true; }
  return <div className="ranking-page text-[#E8E8E8]"><Navbar user={user}/><GlobalRanking snapshot={snapshot} user={user} unavailable={unavailable}/></div>;
}
