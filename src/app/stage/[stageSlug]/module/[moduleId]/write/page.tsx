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
  const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  const done = await getCompletedSteps(user.id, moduleItem.id);
  if (computeStepStates(done).writing === 'locked') {
    redirect(`/stage/${stage.slug}/module/${moduleItem.id}`);
  }

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort((a, b) => a.order_index - b.order_index);
  const drawings = await getWritingDrawings(user.id, moduleItem.id);

  return (
    <div className="relative min-h-screen bg-[#07070a] text-[#f2f0ee] font-sans">
      <div
        className="fixed inset-0 bg-no-repeat z-0 pointer-events-none animate-fade"
        style={{ backgroundImage: `url('/images/japanese-night-bg.webp')`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.88) 0%, rgba(5,5,7,.6) 40%, rgba(5,5,7,.4) 100%), linear-gradient(180deg, rgba(5,5,7,.5) 0%, rgba(5,5,7,0) 25%, rgba(5,5,7,.4) 100%)',
        }}
      />
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pb-10">
        <WritingPractice moduleId={moduleItem.id} stageSlug={stage.slug} characters={characters} initial={drawings} />
      </main>
    </div>
  );
}
