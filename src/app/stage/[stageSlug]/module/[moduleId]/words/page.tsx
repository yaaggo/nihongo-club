import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, WORDS } from '@/lib/content/data';
import { getCumulativeCharacters } from '@/lib/exercises/generator';
import { getCompletedSteps } from '@/lib/journey/service';
import { computeStepStates, exerciseIdForStep } from '@/lib/journey/steps';
import { buildGuidedItems } from '@/lib/words/tutorial';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { WordsTutorial } from '@/components/words/WordsTutorial';

export default async function WordsPage({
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

  const journeyHref = `/stage/${stage.slug}/module/${moduleItem.id}`;
  const isAdmin = user.username.toLowerCase() === 'admin';
  const done = await getCompletedSteps(user.id, moduleItem.id);
  if (computeStepStates(done, isAdmin).words === 'locked') redirect(journeyHref);

  const words = WORDS.filter((w) => w.module_id === moduleItem.id);
  const characters = getCumulativeCharacters(moduleItem.id);

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans">
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pb-10">
        <WordsTutorial
          words={words}
          characters={characters}
          items={buildGuidedItems(words, characters)}
          exerciseHref={`/stage/${stage.slug}/exercise/${exerciseIdForStep('words', moduleItem.id)}`}
          journeyHref={journeyHref}
        />
      </main>
    </div>
  );
}
