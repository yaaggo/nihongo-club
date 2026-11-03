import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, EXERCISES } from '@/lib/content/data';
import { getCompletedSteps } from '@/lib/journey/service';
import { getJourneySteps, computeStepStates } from '@/lib/journey/steps';
import { Navbar } from '@/components/ui/Navbar';
import { SpeedrunRunner } from '@/components/exercises/SpeedrunRunner';

export default async function ExercisePage({
  params,
}: {
  params: Promise<{ stageSlug: string; exerciseId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug, exerciseId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const exercise = EXERCISES.find((e) => e.id === exerciseId && e.is_available);

  if (!stage || !exercise) {
    notFound();
  }

  const isAdmin = user.username.toLowerCase() === 'admin';

  // Exercícios da jornada só abrem quando o nível correspondente está liberado.
  const moduleSteps = getJourneySteps(exercise.module_id);
  const journeyStep = moduleSteps.find((s) => s.exerciseId === exercise.id);
  const journeyHref = `/stage/${stage.slug}/module/${exercise.module_id}`;
  if (journeyStep) {
    const done = await getCompletedSteps(user.id, exercise.module_id);
    if (computeStepStates(done, isAdmin, moduleSteps)[journeyStep.key] === 'locked') {
      redirect(journeyHref);
    }
  }

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />
      <main className="py-6">
        <SpeedrunRunner
          exerciseId={exercise.id}
          stageSlug={stage.slug}
          exerciseTitle={exercise.title}
          backHref={journeyStep ? journeyHref : undefined}
          isAdmin={isAdmin}
        />
      </main>
    </div>
  );
}
