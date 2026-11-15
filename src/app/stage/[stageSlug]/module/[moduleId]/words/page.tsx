import { isAdministrator } from '@/lib/auth/admin';
import { isModuleUnlocked, isStepUnlocked } from '@/lib/journey/service';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getCumulativeCharacters } from '@/lib/exercises/generator';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { buildGuidedItems } from '@/lib/words/tutorial';
import { createWordsProof } from '@/lib/words/completion-proof';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { WordsTutorial } from '@/components/words/WordsTutorial';

export default async function WordsPage({
  params,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, MODULES, WORDS } = await getContent();
  if (!user) redirect('/login');

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && (m.is_available || isAdministrator(user)));
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  const journeyHref = `/stage/${stage.slug}/module/${moduleItem.id}`;
  if (!(await isModuleUnlocked(user.id, moduleItem.id))) redirect(`/stage/${stage.slug}`);
  const { steps } = await getPersistedJourneyConfig(moduleItem.id);
  if (!(await isStepUnlocked(user.id, moduleItem.id, 'words'))) redirect(journeyHref);

  const words = WORDS.filter((w) => w.module_id === moduleItem.id);
  const characters = getCumulativeCharacters(moduleItem.id, await getContent());
  const items = buildGuidedItems(words, characters);
  // Depois das Palavras vem a etapa seguinte do mapa: a Velocidade nos módulos comuns; nos de regra, o próximo exercício.
  const next = steps[steps.findIndex((s) => s.key === 'words') + 1];
  const continueHref = next?.exerciseId ? `/stage/${stage.slug}/exercise/${next.exerciseId}` : journeyHref;
  const continueLabel = !next || next.key === 'words_speedrun' ? 'Palavras contra o tempo' : next.title;

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans">
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pb-10">
        <WordsTutorial
          moduleId={moduleItem.id}
          words={words}
          characters={characters}
          items={items}
          completionProof={createWordsProof(user.id, moduleItem.id, items)}
          exerciseHref={continueHref}
          continueLabel={continueLabel}
          journeyHref={journeyHref}
        />
      </main>
    </div>
  );
}
