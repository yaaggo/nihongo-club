import Link from 'next/link';
import { PersonalRecords } from '@/components/leaderboard/PersonalRecords';
import { moduleRankingHref, moduleTimedChallenge } from '@/lib/leaderboard/module';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getProfileById, getAllUserStats, getUserChallengeBest } from '@/lib/db';
import { getContent } from '@/lib/content/repository';
import { Navbar } from '@/components/ui/Navbar';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { Timer, Trophy } from 'lucide-react';

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  const { EXERCISES, STAGE_CHALLENGES, MODULES, STAGES, CHARACTERS } = await getContent();

  const profile = await getProfileById(user.id);
  const { exerciseBests } = await getAllUserStats(user.id);

  const createdAt = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })
    : 'Recentemente';

  const timedRecords = await Promise.all(MODULES.filter((m) => m.is_available).flatMap((moduleItem) => {
    const challenge = moduleTimedChallenge(moduleItem, STAGE_CHALLENGES);
    const stage = STAGES.find((s) => s.id === moduleItem.stage_id);
    return challenge && stage ? [(async () => ({ moduleItem, stage, best: await getUserChallengeBest(user.id, challenge.id) }))()] : [];
  }));

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#E8E8E8] tracking-tight">
            Seu Perfil
          </h1>
          <p className="text-xs text-[#777980] mt-0.5">
            Gerencie sua identidade visual e acompanhe seus recordes
          </p>
        </div>

        {/* Profile Editor */}
        <ProfileEditor user={user} createdAtText={createdAt} />

        {/* Personal Records Summary */}
        <div className="bg-[#151619] border border-[#292B30] rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-6">
            <Trophy className="w-5 h-5 text-[#B83C45]" />
            <h3 className="text-base font-bold text-[#E8E8E8]">
              Seus Recordes Pessoais
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-5">{STAGES.filter((stage) => stage.is_available).map((stage) => <PersonalRecords key={stage.id} modules={MODULES.filter((m) => m.stage_id === stage.id)} exercises={EXERCISES} characters={CHARACTERS} bests={exerciseBests} stageSlug={stage.slug} top1Only={false} />)}</div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2"><Timer size={16} className="text-[#e5484d]"/>Modo Tempo · 60s</h3>
              {timedRecords.map(({ moduleItem, stage, best }) => <Link key={moduleItem.id} href={moduleRankingHref(stage.slug, moduleItem.id)} className="p-3.5 rounded-xl bg-[#101114] border border-[#292B30] flex items-center justify-between gap-3 text-xs hover:border-white/20">
                <span>{moduleItem.title}</span><span className={best ? 'text-[#e5484d] font-semibold' : 'text-[#92949B]'}>{best ? `${best.correct_answers} acertos` : 'Ainda sem recorde'}</span>
              </Link>)}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
