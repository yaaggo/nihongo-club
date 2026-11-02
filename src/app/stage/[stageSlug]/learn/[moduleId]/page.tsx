import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { STAGES, MODULES, CHARACTERS } from '@/lib/content/data';
import { getUserCharacterMnemonics } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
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
  const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);

  if (!stage || !moduleItem) {
    notFound();
  }

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort(
    (a, b) => a.order_index - b.order_index
  );

  const initialMnemonics = await getUserCharacterMnemonics(
    user.id,
    characters.map((c) => c.id)
  );

  return (
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />
      <main className="py-8">
        <LearnFlashcards
          characters={characters}
          moduleTitle={moduleItem.title}
          stageSlug={stage.slug}
          moduleId={moduleItem.id}
          initialMnemonics={initialMnemonics}
        />
      </main>
    </div>
  );
}
