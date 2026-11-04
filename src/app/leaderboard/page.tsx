import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Trophy } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { Navbar } from '@/components/ui/Navbar';

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ exercise?: string; challenge?: string }> }) {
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
  return <div className="min-h-screen text-[#E8E8E8]"><Navbar user={user}/>
    <main className="max-w-2xl mx-auto px-5 py-16 text-center">
      <Trophy size={40} className="mx-auto text-[#e5484d] mb-5"/>
      <h1 className="text-3xl font-semibold">Ranking global</h1>
      <span className="inline-block mt-4 rounded-full border border-white/10 px-3 py-1 text-xs text-[#b5b0ae]">Em breve</span>
      <p className="text-[#a09b9b] mt-5 leading-relaxed">A classificação global será implementada em breve. Por enquanto, dispute os rankings de cada atividade e o Modo Tempo de cada módulo.</p>
      <div className="flex flex-wrap justify-center gap-3 mt-8">{content.MODULES.filter((m) => m.is_available).map((m) => {
        const stage = content.STAGES.find((s) => s.id === m.stage_id);
        return stage ? <Link key={m.id} href={moduleRankingHref(stage.slug, m.id)} className="rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/5">{m.title}</Link> : null;
      })}</div>
    </main>
  </div>;
}
