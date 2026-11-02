import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, STAGE_CHALLENGES } from '@/lib/content/data';
import { Navbar } from '@/components/ui/Navbar';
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
  const challenge = STAGE_CHALLENGES.find((c) => c.id === challengeId && c.is_available);

  if (!stage || !challenge) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#101114] text-[#E8E8E8]">
      <Navbar user={user} />
      <main className="py-6">
        <ChallengeRunner
          challengeId={challenge.id}
          stageSlug={stage.slug}
          challengeTitle={challenge.title}
        />
      </main>
    </div>
  );
}
