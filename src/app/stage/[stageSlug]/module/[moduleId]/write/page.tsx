import { isAdministrator } from '@/lib/auth/admin';
import { isModuleUnlocked, isStepUnlocked } from '@/lib/journey/service';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getWritingDrawings } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { WritingPractice } from '@/components/writing/WritingPractice';
import { DAKUTEN_MODULE_ID, dakutenGroup } from '@/lib/journey/dakuten';

export default async function WritePage({
  params,
  searchParams,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
  searchParams?: Promise<{ grupo?: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, MODULES, CHARACTERS } = await getContent();
  if (!user) redirect('/login');

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && (m.is_available || isAdministrator(user)));
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  if (!(await isModuleUnlocked(user.id, moduleItem.id))) redirect(`/stage/${stage.slug}`);
  const isAdmin = isAdministrator(user);
  if (!(await isStepUnlocked(user.id, moduleItem.id, 'writing'))) {
    redirect(`/stage/${stage.slug}/module/${moduleItem.id}`);
  }

  const query = await searchParams;
  const group = moduleItem.id === DAKUTEN_MODULE_ID && query?.grupo ? dakutenGroup(query.grupo) : undefined;
  if (moduleItem.id === DAKUTEN_MODULE_ID && !group) redirect(`/stage/${stage.slug}?dakuten=1#dakuten-modulo`);
  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id && (!group || group.kana.split(' ').includes(c.japanese_character))).sort((a, b) => a.order_index - b.order_index);
  if (group && characters.length !== 5) notFound();
  const drawings = await getWritingDrawings(user.id, moduleItem.id);

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans">
      <Petals />
      <Navbar user={user} />
      <main className="relative z-10 pb-10">
        <WritingPractice
          userId={user.id}
          moduleId={moduleItem.id}
          stageSlug={stage.slug}
          characters={characters}
          initial={drawings}
          isAdmin={isAdmin}
          dakutenGroupId={group?.id}
        />
      </main>
    </div>
  );
}
