import { isAdministrator } from '@/lib/auth/admin';
import { isModuleUnlocked } from '@/lib/journey/service';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getAllUserStats } from '@/lib/db';
import { getCompletedSteps } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { InteractiveModuleJourney } from '@/components/journey/InteractiveModuleJourney';
import { moduleTimedChallenge } from '@/lib/leaderboard/module';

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
  const { STAGES, MODULES, CHARACTERS, STAGE_CHALLENGES } = await getContent();
  if (!user) redirect('/login');

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug || s.id === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && (m.is_available || isAdministrator(user)));
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  if (!(await isModuleUnlocked(user.id, moduleItem.id))) redirect(`/stage/${stage.slug}`);
  const isAdmin = isAdministrator(user);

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

  const finalExercise = initialSteps.find((s) => s.key === 'summit')?.exerciseId;
  const best = finalExercise ? exerciseBests[finalExercise] : undefined;
  const bestTime = best ? formatTime(best.duration_ms) : 'Ainda sem recorde';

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
        timedChallengeId={moduleTimedChallenge(moduleItem, STAGE_CHALLENGES)?.id}
      />
    </div>
  );
}
