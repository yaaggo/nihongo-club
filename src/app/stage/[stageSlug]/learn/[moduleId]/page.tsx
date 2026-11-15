import { isAdministrator } from '@/lib/auth/admin';
import { isModuleUnlocked, isStepUnlocked } from '@/lib/journey/service';
import { redirect, notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getContent } from '@/lib/content/repository';
import { getStoredSteps, getUserCharacterMnemonics } from '@/lib/db';
import { DAKUTEN_MODULE_ID, dakutenFamilyGroup, dakutenGroup, dakutenGroupAvailable } from '@/lib/journey/dakuten';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { LearnFlashcards } from '@/components/learn/LearnFlashcards';
import { ModuleIntroduction, type SubmoduleIntro } from '@/components/learn/ModuleIntroduction';
import { comboSubGroup } from '@/lib/journey/combinacoes';
import { ruleFor } from '@/lib/content/regras';
import { RuleLesson } from '@/components/learn/RuleLesson';

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
  searchParams?: Promise<{ grupo?: string }>;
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
  // Módulos de regra de leitura (Vogais longas, Partículas, っ): a etapa Aprender é uma Lição explicativa.
  const rule = ruleFor(moduleItem.id);
  if (rule) {
    if (!(await isStepUnlocked(user.id, moduleItem.id, 'learn'))) redirect(`/stage/${stage.slug}/module/${moduleItem.id}`);
    return (
      <div className="learn-screen relative text-[#E8E8E8]">
        <Petals />
        <Navbar user={user} />
        <main className="learn-main relative z-10">
          <ModuleIntroduction title={moduleItem.title} description={moduleItem.description} stageSlug={stage.slug} moduleId={moduleItem.id} characters={rule.glyphs} rule={rule.concept}>
            <RuleLesson slides={rule.slides} moduleTitle={moduleItem.title} stageSlug={stage.slug} moduleId={moduleItem.id} symbol={rule.symbol} />
          </ModuleIntroduction>
        </main>
      </div>
    );
  }
  const query = await searchParams;
  const group = moduleItem.id === DAKUTEN_MODULE_ID && query?.grupo ? dakutenGroup(query.grupo) : undefined;
  const familyGroup = dakutenFamilyGroup(moduleItem.id);
  const comboGroupItem = comboSubGroup(moduleItem.id);
  const submodule: SubmoduleIntro | undefined = familyGroup ? {
    name: familyGroup.title,
    explanation: `${familyGroup.id === 'p' ? 'O handakuten (゜), um pequeno círculo' : 'O dakuten (゛), formado por dois pequenos traços'} muda o som de caracteres que você já conhece. ${familyGroup.description}`,
    example: `${familyGroup.base} → ${familyGroup.kana}`,
  } : comboGroupItem ? {
    name: `Combinações — ${comboGroupItem.label}`,
    explanation: `Cada combinação junta um kana a ゃ, ゅ ou ょ pequenos, escritos menores e ao lado, e forma um único som, numa batida só. Aqui, ${comboGroupItem.base} (${comboGroupItem.baseRomaji}) vira ${comboGroupItem.kana.replaceAll(' ', ', ')} (${comboGroupItem.romaji.replaceAll(' ', ', ')}). Compare: ${comboGroupItem.base}や lê-se ${comboGroupItem.baseRomaji}-ya (duas batidas), mas ${comboGroupItem.kana.split(' ')[0]} lê-se ${comboGroupItem.romaji.split(' ')[0]} (uma só).`,
    example: `${comboGroupItem.base} → ${comboGroupItem.kana}`,
  } : undefined;
  if (moduleItem.id === DAKUTEN_MODULE_ID) {
    if (!group) redirect(`/stage/${stage.slug}?dakuten=1#dakuten-modulo`);
    const stored = await getStoredSteps(user.id, moduleItem.id);
    if (!(await isStepUnlocked(user.id, moduleItem.id, 'learn')) || !dakutenGroupAvailable(group.id, stored, isAdmin)) redirect(`/stage/${stage.slug}?dakuten=1#dakuten-modulo`);
  }

  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id && (!group || group.kana.split(' ').includes(c.japanese_character))).sort(
    (a, b) => a.order_index - b.order_index
  );
  if (group && characters.length !== 5) notFound();

  const initialMnemonics = await getUserCharacterMnemonics(
    user.id,
    characters.map((c) => c.id)
  );

  return (
    <div className="learn-screen relative text-[#E8E8E8]">
      <Petals />
      <Navbar user={user} />
      <main className="learn-main relative z-10">
        <ModuleIntroduction title={moduleItem.title} description={moduleItem.description} stageSlug={stage.slug} moduleId={moduleItem.id} characters={characters.map(character => character.japanese_character)} submodule={submodule}>
        <LearnFlashcards
          characters={characters}
          moduleTitle={moduleItem.title}
          stageSlug={stage.slug}
          moduleId={moduleItem.id}
          initialMnemonics={initialMnemonics}
          isAdmin={isAdmin}
          dakutenGroupId={group?.id}
        />
        </ModuleIntroduction>
      </main>
    </div>
  );
}
