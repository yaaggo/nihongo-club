import { isAdministrator } from '@/lib/auth/admin';
import { isModuleUnlocked } from '@/lib/journey/service';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getContent } from '@/lib/content/repository';
import { getUserCharacterMnemonics } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { LearnFlashcards } from '@/components/learn/LearnFlashcards';

export default async function LearnPage({
  params,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, MODULES, CHARACTERS } = await getContent();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && (m.is_available || isAdministrator(user)));

  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) {
    notFound();
  }

  if (!(await isModuleUnlocked(user.id, moduleItem.id))) redirect(`/stage/${stage.slug}`);
  const isAdmin = isAdministrator(user);

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort(
    (a, b) => a.order_index - b.order_index
  );

  const initialMnemonics = await getUserCharacterMnemonics(
    user.id,
    characters.map((c) => c.id)
  );

  return (
    <div className="learn-screen relative text-[#E8E8E8]">
      <Petals />
      <Navbar user={user} />
      <main className="learn-main relative z-10">
        <LearnFlashcards
          characters={characters}
          moduleTitle={moduleItem.title}
          stageSlug={stage.slug}
          moduleId={moduleItem.id}
          initialMnemonics={initialMnemonics}
          isAdmin={isAdmin}
        />
      </main>
    </div>
  );
}
