import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, STAGE_CHALLENGES } from '@/lib/content/data';
import { Navbar } from '@/components/ui/Navbar';
import { isChallengeUnlocked, CHALLENGE_UNLOCKS } from '@/lib/journey/service';
import { ChallengeRunner } from '@/components/challenge/ChallengeRunner';

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ stageSlug: string; challengeId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug, challengeId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const challenge = STAGE_CHALLENGES.find((c) => (c.id === challengeId || c.slug === challengeId) && c.is_available);

  if (!stage || !challenge) {
    notFound();
  }

  const isAdmin = user.username.toLowerCase() === 'admin';

  const targetModuleId = CHALLENGE_UNLOCKS[challenge.id]?.moduleId ?? 'hiragana-vogais';
  const journeyHref = `/stage/${stage.slug}/module/${targetModuleId}`;
  if (!isAdmin && !(await isChallengeUnlocked(user.id, challenge.id))) {
    redirect(journeyHref);
  }

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />
      <main className="py-6">
        <ChallengeRunner
          challengeId={challenge.id}
          stageSlug={stage.slug}
          challengeTitle={challenge.title}
          backHref={challenge.time_limit_ms ? journeyHref : undefined}
          isAdmin={isAdmin}
        />
      </main>
    </div>
  );
}
