import { isAdministrator } from '@/lib/auth/admin';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getContent } from '@/lib/content/repository';
import { isExerciseUnlocked } from '@/lib/journey/service';
import { Navbar } from '@/components/ui/Navbar';
import { SpeedrunRunner } from '@/components/exercises/SpeedrunRunner';

export default async function ExercisePage({
  params,
}: {
  params: Promise<{ stageSlug: string; exerciseId: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, EXERCISES, MODULES, CHARACTERS } = await getContent();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug, exerciseId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const exercise = EXERCISES.find((e) => e.id === exerciseId && e.is_available);

  if (!stage || !exercise || !MODULES.some((m) => m.id === exercise.module_id && m.stage_id === stage.id)) {
    notFound();
  }

  const isAdmin = isAdministrator(user);

  // Exercícios da jornada só abrem quando o nível correspondente está liberado.
  const journeyHref = `/stage/${stage.slug}/module/${exercise.module_id}`;
  if (!(await isExerciseUnlocked(user.id, exercise.id))) redirect(journeyHref);

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />
      <main className="activity-game-main py-6">
        <SpeedrunRunner
          exerciseId={exercise.id}
          stageSlug={stage.slug}
          exerciseTitle={exercise.title}
          moduleCharacter={CHARACTERS.filter((character) => character.module_id === exercise.module_id).sort((a, b) => a.order_index - b.order_index)[0]?.japanese_character}
          backHref={journeyHref}
          isAdmin={isAdmin}
        />
      </main>
    </div>
  );
}
