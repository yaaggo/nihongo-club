import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, MODULES, CHARACTERS } from '@/lib/content/data';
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
  if (!user) {
    redirect('/login');
  }

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && m.is_available);

  if (!stage || !moduleItem) {
    notFound();
  }

  const isAdmin = user.username.toLowerCase() === 'admin';

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort(
    (a, b) => a.order_index - b.order_index
  );

  const initialMnemonics = await getUserCharacterMnemonics(
    user.id,
    characters.map((c) => c.id)
  );

  return (
    <div className="relative min-h-screen text-[#E8E8E8]">
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pt-1 pb-6 sm:pt-2 sm:pb-8">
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
