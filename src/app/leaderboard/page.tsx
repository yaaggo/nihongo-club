import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isTeacher } from '@/lib/auth/roles';
import { getContent } from '@/lib/content/repository';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { Navbar } from '@/components/ui/Navbar';
import { RankingScreen } from '@/components/leaderboard/RankingScreen';
import { getGlobalRanking, rankingPage, type RankingSnapshot } from '@/lib/ranking/service';
import { boardId, getBoard, personalDuelStats, type BoardSnapshot } from '@/lib/ranking/boards';

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ exercise?: string; challenge?: string; page?: string; tab?: string }> }) {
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
  const tab = boardId(query.tab);
  const page = rankingPage(query.page);
  let global: RankingSnapshot = { entries: [], personal: null, total: 0, page: 1 };
  let board: BoardSnapshot | null = null;
  let unavailable = false;
  let duel = { wins: 0, losses: 0 };
  try {
    // O painel pessoal (elo e composição do RP) vem sempre do ranking geral; a tabela, do quadro escolhido.
    [global, duel, board] = await Promise.all([
      getGlobalRanking(user.id, tab === 'geral' ? page : 1),
      isTeacher(user) ? duel : personalDuelStats(user.id),
      tab === 'geral' ? Promise.resolve(null) : getBoard(tab, user.id, page),
    ]);
  } catch (error) { console.error('Ranking unavailable:', error); unavailable = true; }
  return <div className="text-[#E8E8E8]"><Navbar user={user}/><RankingScreen tab={tab} user={user} global={global} board={board} duel={duel} unavailable={unavailable}/></div>;
}
