import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, EXERCISES } from '@/lib/content/data';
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

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F1F0ED]">
      <Navbar user={user} />
      <main className="py-6">
        <SpeedrunRunner
          exerciseId={exercise.id}
          stageSlug={stage.slug}
          exerciseTitle={exercise.title}
        />
      </main>
    </div>
  );
}
