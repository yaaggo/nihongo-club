import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, CHARACTERS } from '@/lib/content/data';
import { getAllUserStats } from '@/lib/db';
import { getCompletedSteps } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/steps';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { InteractiveModuleJourney } from '@/components/journey/InteractiveModuleJourney';

function formatTime(ms: number) {
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  return `${Math.floor(totalSec / 60)}m ${Math.floor(totalSec % 60)}s`;
}

export default async function ModuleJourneyPage({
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

  const isAdmin = user.username.toLowerCase() === 'admin';

  if (!isAdmin && moduleId === 'hiragana-linha-k') {
    const vogaisDone = await getCompletedSteps(user.id, 'hiragana-vogais');
    if (!vogaisDone.has('summit')) {
      redirect(`/stage/${stageSlug}`);
    }
  }

  const [done, { exerciseBests }] = await Promise.all([
    getCompletedSteps(user.id, moduleItem.id),
    getAllUserStats(user.id),
  ]);

  const {
    steps: initialSteps,
    bonusCoords: initialBonusCoords,
    moduleUpdates,
  } = await getPersistedJourneyConfig(moduleItem.id);

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort(
    (a, b) => a.order_index - b.order_index
  );

  const times = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestTime = times.length > 0 ? formatTime(Math.min(...times)) : '—';

  return (
    <div className="relative h-screen w-screen overflow-hidden text-[#f2f0ee] font-sans flex flex-col">
      <Petals />
      <Navbar user={user} />

      <InteractiveModuleJourney
        user={user}
        isAdmin={isAdmin}
        stage={stage}
        moduleItem={moduleItem}
        characters={characters}
        initialSteps={initialSteps}
        initialBonusCoords={initialBonusCoords}
        initialModuleUpdates={moduleUpdates}
        doneStepKeys={[...done]}
        bestTime={bestTime}
      />
    </div>
  );
}
