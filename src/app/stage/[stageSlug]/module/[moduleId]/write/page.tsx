import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, CHARACTERS } from '@/lib/content/data';
import { getWritingDrawings } from '@/lib/db';
import { getCompletedSteps } from '@/lib/journey/service';
import { computeStepStates } from '@/lib/journey/steps';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { WritingPractice } from '@/components/writing/WritingPractice';

export default async function WritePage({
  params,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && m.is_available);
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  const isAdmin = user.username.toLowerCase() === 'admin';
  const done = await getCompletedSteps(user.id, moduleItem.id);
  if (computeStepStates(done, isAdmin).writing === 'locked') {
    redirect(`/stage/${stage.slug}/module/${moduleItem.id}`);
  }

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort((a, b) => a.order_index - b.order_index);
  const drawings = await getWritingDrawings(user.id, moduleItem.id);

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans">
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pb-10">
        <WritingPractice
          moduleId={moduleItem.id}
          stageSlug={stage.slug}
          characters={characters}
          initial={drawings}
          isAdmin={isAdmin}
        />
      </main>
    </div>
  );
}
