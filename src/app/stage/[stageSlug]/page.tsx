import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isTeacher } from '@/lib/auth/roles';
import { getContent } from '@/lib/content/repository';
import { getAllUserStats, getStoredSteps } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import { isModuleUnlocked } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { getUserPassedFinals } from '@/lib/db';
import { getEloState } from '@/lib/reviews/service';
import { hoursUntilReview } from '@/lib/reviews/config';
import { ModuleLink, ReviewBadge, type ModuleReviewInfo } from '@/components/stage/ModuleReview';
import { ReviewRefresh } from '@/components/elo/ReviewRefresh';
import { PersonalRecords } from '@/components/leaderboard/PersonalRecords';
import { Petals } from '@/components/ui/Petals';
import { StageEmblem } from '@/components/stage/StageEmblem';
import { SilabarioModalTrigger } from '@/components/stage/SilabarioModalTrigger';
import { SubmoduleGroup, type SubmoduleItem } from '@/components/stage/SubmoduleGroup';
import { ScrollToCurrentModule } from '@/components/stage/ScrollToCurrentModule';
import { DAKUTEN_GROUPS, DAKUTEN_MODULE_ID, dakutenFamilyGroup, dakutenFamilyModuleId } from '@/lib/journey/dakuten';
import { COMBO_GROUPS, COMBO_LEGACY_MODULE_ID, comboSubGroup, comboSubModuleId } from '@/lib/journey/combinacoes';
import { moduleSymbol } from '@/lib/content/regras';
import {
  Lock,
  ChevronRight,
  Play,
  SquareStack,
} from 'lucide-react';

interface HiraganaModuleItem {
  id: string;
  slug: string;
  kana: string;
  title: string;
  desc: string;
  charCount?: number;
  isUnlocked: boolean;
  done?: boolean;
}

export default async function StagePage({
  params,
}: {
  params: Promise<{ stageSlug: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, MODULES, CHARACTERS, WORDS, EXERCISES } = await getContent();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  if (!stage || !stage.is_available) {
    notFound();
  }

  const teacher = isTeacher(user);
  const [{ exerciseBests, completedExerciseIds }, eloState] = await Promise.all([
    getAllUserStats(user.id),
    teacher ? null : getEloState(user.id).catch(() => null), // sem o banco de revisões a tela segue sem os selos
  ]);
  // Revisões só existem para módulos concluídos: horas que faltam (arredondadas para cima) ou disponível agora.
  const reviewNow = eloState ? Date.parse(eloState.as_of) : 0; // sem estado, não há revisões
  const reviewByModule = new Map<string, ModuleReviewInfo>((eloState?.reviews ?? []).map((review) => [review.module_id, {
    hours: hoursUntilReview(review.due_at, reviewNow), due: Date.parse(review.due_at) <= reviewNow,
    href: `/elo/review/${encodeURIComponent(review.module_id)}`, full: review.full_required,
  }]));
  const nextReviewDue = (eloState?.reviews ?? []).filter((review) => Date.parse(review.due_at) > reviewNow).map((review) => review.due_at).sort()[0] ?? null;

  // Progresso em Hiragana
  const availableExercises = EXERCISES.filter((e) => e.is_available && MODULES.some((m) => m.id === e.module_id && m.stage_id === stage.id && m.is_available));
  const completedSet = new Set([...(completedExerciseIds || []), ...Object.keys(exerciseBests)]);
  const completedCount = availableExercises.filter((e) => completedSet.has(e.id)).length;

  // O módulo único de Dakuten ficou oculto: suas famílias agora são os submódulos de Dakuten e Handakuten.
  const stageModules = MODULES.filter((m) => m.stage_id === stage.id && m.id !== DAKUTEN_MODULE_ID && m.id !== COMBO_LEGACY_MODULE_ID).sort((a,b) => a.order_index - b.order_index);
  const completedModulesList = await Promise.all(
    stageModules.map(async (mod) => {
      if (teacher) return mod.is_available;
      const { steps } = await getPersistedJourneyConfig(mod.id);
      const final = steps.find((s) => s.key === 'summit');
      if (!final?.exerciseId) return false;
      return (await getUserPassedFinals(user.id)).has(final.exerciseId);
    })
  );
  const completedModulesCount = completedModulesList.filter(Boolean).length;
  const moduleTotal = teacher ? stageModules.filter(mod => mod.is_available).length : stageModules.length;
  const progressPercent = teacher ? (moduleTotal ? 100 : 0) : Math.round((completedCount / Math.max(1, availableExercises.length)) * 100);
  const referenceModules = teacher
    ? MODULES.filter(mod => mod.is_available && STAGES.some(s => s.id === mod.stage_id && s.is_available))
    : MODULES;
  // A consulta acompanha as etapas realmente vistas, inclusive antes do desafio final.
  const referenceProgress = await Promise.all(referenceModules.map(async (mod) => ({
    id: mod.id,
    steps: teacher ? [] : await getStoredSteps(user.id, mod.id),
    hasExerciseProgress: EXERCISES.some((exercise) => exercise.module_id === mod.id && completedSet.has(exercise.id)),
  })));
  const learnedCharacterModules = new Set(referenceProgress
    .filter((mod) => teacher || mod.steps.includes('learn') || mod.hasExerciseProgress).map((mod) => mod.id));
  const learnedWordModuleIds = referenceProgress
    .filter((mod) => teacher || mod.steps.includes('words') || mod.steps.includes('words_tutorial') ||
      EXERCISES.some((exercise) => exercise.module_id === mod.id && exercise.exercise_type === 'word' && completedSet.has(exercise.id)))
    .map((mod) => mod.id);
  const seenCharacters = [...new Set(CHARACTERS.filter((character) => learnedCharacterModules.has(character.module_id))
    .map((character) => character.japanese_character))];
  const modules: HiraganaModuleItem[] = await Promise.all(stageModules.map(async (mod) => ({
    id: mod.id, slug: mod.slug, title: mod.title,
    desc: mod.description,
    kana: moduleSymbol(mod.id, CHARACTERS),
    charCount: CHARACTERS.filter((c) => c.module_id === mod.id).length,
    isUnlocked: mod.is_available && (teacher || await isModuleUnlocked(user.id, mod.id)),
    done: completedModulesList[stageModules.indexOf(mod)] === true,
  })));
  // Só o primeiro módulo liberado e ainda não concluído é o "atual" e recebe o botão de destaque.
  const currentModuleId = modules.find((mod) => mod.isUnlocked && !mod.done)?.id;
  const submoduleItems = (groups: readonly { id: string; kana: string }[], moduleIdOf: (id: never) => string, symbolOf: (kana: string) => string): SubmoduleItem[] => groups.flatMap((group) => {
    const item = modules.find((mod) => mod.id === moduleIdOf(group.id as never));
    if (!item) return [];
    return [{ id: item.id, title: item.title, kana: symbolOf(group.kana), description: group.kana, unlocked: item.isUnlocked,
      done: completedModulesList[stageModules.findIndex((mod) => mod.id === item.id)] === true, review: reviewByModule.get(item.id) ?? null }];
  });
  const dakutenSubmodules = submoduleItems(DAKUTEN_GROUPS, dakutenFamilyModuleId, (kana) => kana.split(' ')[0]);
  const comboSubmodules = submoduleItems(COMBO_GROUPS, comboSubModuleId, (kana) => kana.split(' ')[0]);

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans flex flex-col">
<Petals />

      {/* 2. Top Navbar com navegação rápida */}
      <Navbar user={user} />
      <ReviewRefresh dueAt={nextReviewDue} />

      {/* 3. Layout Desktop Single-Viewport (Sem Scroll na Janela inteira) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-4 flex flex-col overflow-visible">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_300px] xl:grid-cols-[300px_minmax(0,1fr)_316px] gap-6 lg:gap-7 items-stretch flex-1 min-h-0 overflow-visible lg:grid-rows-[auto_minmax(0,1fr)]">

          {/* ========================================================
              COLUNA ESQUERDA: Sidebar de Etapas
              (Se estende totalmente para baixo se mesclando com o fim da página)
             ======================================================== */}
          <aside className="max-sm:portrait:hidden lg:col-start-1 lg:row-start-1 lg:row-span-2 w-full h-full rounded-t-[22px] rounded-b-none border border-b-0 border-white/[0.06] bg-gradient-to-b from-[rgba(14,13,15,.6)] via-[rgba(10,9,11,.68)] to-[rgba(5,5,7,.82)] backdrop-blur-[16px] shadow-[0_20px_60px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between shrink-0 animate-up">
            {/* Arte sutil no rodapé da sidebar */}
            <div
              className="absolute left-0 right-0 bottom-0 h-[380px] pointer-events-none opacity-60 overflow-hidden"
              style={{
                WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
                maskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/japanese-night-bg.webp"
                alt=""
                className="absolute -left-6 top-0 w-[800px] h-[450px] max-w-none select-none pointer-events-none"
              />
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-white tracking-tight">Etapas</h2>
                <SilabarioModalTrigger seenCharacters={seenCharacters} allWords={WORDS} completedModuleIds={learnedWordModuleIds} />
              </div>

              {/* Lista Vertical de Etapas */}
              <div className="space-y-2.5">
                {/* Item 1: Ativo (Hiragana) */}
                <Link
                  href="/stage/hiragana"
                  className="h-[56px] rounded-xl px-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_8px_28px_rgba(190,40,45,.3)] bg-gradient-to-r from-[rgba(200,58,62,.95)] via-[rgba(125,34,38,.9)] to-[rgba(70,24,28,.85)] text-white hover:translate-x-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_10px_34px_rgba(210,50,55,.5)] transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    >
                      <path d="M2.5 5.5c3 1.2 16 1.2 19 0M5 9.5h14M7 5.5v15M17 5.5v15M12 6v3.5" />
                    </svg>
                    <span className="text-[15px] font-semibold tracking-wide">Hiragana</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-white/80 font-normal font-mono">
                      {completedModulesCount} / {moduleTotal}
                    </span>
                    <ChevronRight className="w-4 h-4 text-white stroke-[2.4]" />
                  </div>
                </Link>

                {/* Item 2: Bloqueado (Katakana) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Katakana</span>
                </div>

                {/* Item 3: Bloqueado (Vocabulário) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Vocabulário</span>
                </div>

                {/* Item 4: Bloqueado (Gramática) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Gramática</span>
                </div>
                {['Kanji', 'Compreensão'].map((title) => (
                  <div key={title} aria-disabled="true" className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                    <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                    <span className="text-[14px] font-medium">{title}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rodapé da Sidebar */}
            <div className="relative z-10 pt-4 text-center">
              <span className="text-[11px] text-[#777475] tracking-wider uppercase">
                Etapa Fundamental • 01
              </span>
            </div>
          </aside>

          {/* ========================================================
              COLUNA CENTRAL: Cabeçalho da Etapa + Lista Scrollável de Módulos
             ======================================================== */}
            {/* 1. Cabeçalho da Etapa (Hero Header) */}
            {/* Celular em pé: faixa de etapas no lugar da barra lateral (no computador nada muda). */}
          <nav aria-label="Etapas" className="hidden max-sm:portrait:flex order-2 items-center gap-2 overflow-x-auto -mx-1 px-1 pb-1 [scrollbar-width:none]">
            <Link href="/stage/hiragana" className="shrink-0 h-11 px-4 rounded-full flex items-center gap-2 text-[14px] font-semibold text-white bg-gradient-to-r from-[rgba(200,58,62,.95)] to-[rgba(95,28,32,.9)] shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_6px_18px_rgba(190,40,45,.3)]">
              Hiragana <span className="text-[12px] font-mono text-white/80">{completedModulesCount}/{moduleTotal}</span>
            </Link>
            {['Katakana', 'Vocabulário', 'Gramática', 'Kanji', 'Compreensão'].map((title) => (
              <div key={title} aria-disabled="true" className="shrink-0 h-11 px-4 rounded-full flex items-center gap-2 text-[14px] text-[#8e898a] bg-[rgba(14,13,15,.72)] border border-white/[0.07]">
                <Lock className="w-3.5 h-3.5 stroke-[1.6]" />{title}
              </div>
            ))}
            <SilabarioModalTrigger seenCharacters={seenCharacters} allWords={WORDS} completedModuleIds={learnedWordModuleIds} />
          </nav>

          <div className="max-sm:portrait:order-1 lg:col-start-2 lg:col-span-2 lg:row-start-1 shrink-0 overflow-visible lg:grid lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_316px] lg:gap-7">
            <div className="min-w-0 overflow-visible">
              <div className="flex items-center gap-5 sm:gap-6 mb-3 overflow-visible">
                <StageEmblem size={114} alt="Hiragana" imageSrc="/images/stage-hiragana-emblem.webp" />

                {/* Bloco de Informações da Etapa */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#f09093] mb-1">Sua jornada</p>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#6b1d21] text-red-200 text-xs font-medium tracking-wide animate-up">
                    Etapa {stage.order_index}
                  </span>

                  <div className="flex items-center justify-between gap-3">
                    <h1 className="font-[family-name:var(--font-title)] text-[32px] sm:text-[44px] font-bold text-[#F0E8E2] tracking-[-0.5px] mt-0.5 leading-[1.1] animate-up">
                      {stage.title}
                    </h1>
                    <Link href="/flashcards" aria-label="Flashcards de palavras" title="Flashcards de palavras"
                      className="grid place-items-center w-11 h-11 shrink-0 mr-[17px] sm:mr-[29px] rounded-full bg-white/[0.05] ring-1 ring-white/[0.12] text-[#d1d5db] hover:text-white hover:bg-[#ef4444]/20 hover:ring-[#ef4444]/50 transition-colors animate-up">
                      <SquareStack size={21} aria-hidden="true" />
                    </Link>
                  </div>

                  <p className="text-sm sm:text-[16px] text-[#d0cbc9] mt-0.5 leading-snug animate-up">
                    O primeiro passo para ler e escrever em japonês.
                  </p>

                  <div className="flex items-center gap-3 mt-2">
                    <p className="text-xs sm:text-[13px] text-[#c4bfbd] font-medium animate-up">
                      {completedModulesCount} / {moduleTotal} {teacher ? 'módulos liberados pelo cargo de professor' : 'módulos concluídos'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Barra de Progresso Linear */}
              <div className="w-full max-w-[620px] h-[5px] rounded-[3px] bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-[3px] bg-gradient-to-r from-[#b8383b] to-[#e5484d] shadow-[0_0_12px_rgba(229,72,77,.6)] animate-grow"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <section className="max-sm:portrait:order-3 lg:col-start-2 lg:row-start-2 min-h-0 flex flex-col overflow-visible">
            {/* 2. Seção "Módulos" com Sistema de Rolagem Interna */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden max-sm:portrait:overflow-visible">
              <div className="flex items-center justify-between shrink-0 mb-2">
                <h2 className="text-xl sm:text-[22px] font-semibold text-white tracking-tight animate-up">
                  Módulos
                </h2>
              </div>

              {/* Container de Rolagem dos Módulos (Scroll apenas neste componente) */}
              <div className="module-fade-list flex-1 min-h-0 max-h-[min(500px,calc(100vh-250px))] max-sm:portrait:max-h-none max-sm:portrait:overflow-visible max-sm:portrait:pr-0 overflow-y-auto pr-2 space-y-2.5 modules-scroll py-2 sm:py-4">
                <ScrollToCurrentModule targetId={
                  dakutenSubmodules.some((item) => item.id === currentModuleId) ? 'dakuten-modulo'
                    : comboSubmodules.some((item) => item.id === currentModuleId) ? 'combinacoes-modulo'
                    : currentModuleId
                } />
                {modules.map((mod) => {
                  const family = dakutenFamilyGroup(mod.id);
                  const combo = comboSubGroup(mod.id);
                  // Dakuten e Combinações aparecem como módulos únicos; o botão vermelho abre os submódulos.
                  if (family?.id === 'g') return <SubmoduleGroup key="hiragana-dakuten-submodules" id="dakuten-modulo" symbol="が" title="Dakuten e Handakuten" subtitle={`Descubra como as marcas transformam os sons. ${DAKUTEN_GROUPS.length} submódulos · 300 RP.`} stageSlug={stage.slug} submodules={dakutenSubmodules} />;
                  if (combo?.id === 'ky') return <SubmoduleGroup key="hiragana-combinacoes-submodules" id="combinacoes-modulo" symbol="きゃ" title="Combinações" subtitle={`Sons contraídos com ゃ, ゅ e ょ pequenos. ${COMBO_GROUPS.length} submódulos · 400 RP.`} stageSlug={stage.slug} submodules={comboSubmodules} />;
                  if (family || combo) return null;
                  if (mod.isUnlocked) {
                    return (
                      <ModuleLink
                        key={mod.id}
                        moduleId={mod.id}
                        title={mod.title}
                        review={mod.done ? reviewByModule.get(mod.id) : null}
                        href={`/stage/${stage.slug}/module/${mod.id}`}
                        className="module-fade-item min-h-[88px] sm:h-[96px] rounded-[14px] bg-gradient-to-r from-[rgba(60,22,26,.55)] to-[rgba(22,20,22,.82)] backdrop-blur-[10px] border border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.05)] px-4 sm:px-5 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#e5484d]/50 group cursor-pointer"
                      >
                        {/* Faixa Vermelha Luminosa na Borda Esquerda */}
                        <div className="w-[5px] h-full absolute left-0 top-0 bottom-0 bg-gradient-to-b from-[#e5484d] to-[#a02a2e] shadow-[0_0_16px_rgba(229,72,77,.7)]" />

                        {/* Lado Esquerdo: Box do Caractere + Títulos */}
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-[54px] h-[54px] sm:w-[62px] sm:h-[62px] rounded-xl bg-gradient-to-br from-[#37333a] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] flex items-center justify-center shrink-0 text-3xl font-serif-jp text-[#f2f0ee] group-hover:scale-105 transition-transform">
                            {mod.kana}
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-base sm:text-[18px] font-semibold text-white tracking-tight group-hover:text-red-200 transition-colors">
                              {mod.title}
                            </h3>
                            <p className="text-[13px] sm:text-[14px] text-[#b5b0ae] truncate mt-0.5">
                              {mod.desc}
                            </p>
                          </div>
                        </div>

                        {/* Direita: Botão CTA "Continuar" com Pulsação e Brilho Fluído */}
                        <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto shrink-0 [&>:last-child]:flex-1 sm:[&>:last-child]:flex-none">
                        {mod.done && reviewByModule.get(mod.id) && <ReviewBadge review={reviewByModule.get(mod.id)!} />}
                        {mod.id === currentModuleId || !mod.done || reviewByModule.get(mod.id)?.due ? (
                          <div
                            className="w-full sm:w-[145px] h-[46px] sm:h-[50px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] overflow-hidden flex items-center justify-center gap-2 text-sm sm:text-[15px] font-semibold text-white relative animate-pulse-btn group-hover:scale-[1.03] transition-transform duration-150 shadow-lg shrink-0 pointer-events-none"
                          >
                            {/* Brilho Animado Contínuo sem congelamentos */}
                            <div className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
                            <Play className="w-4 h-4 fill-white" />
                            <span>{mod.done ? 'Revisar' : 'Continuar'}</span>
                          </div>
                        ) : (
                          <div className="w-full sm:w-[145px] h-[46px] sm:h-[50px] rounded-[10px] bg-white/[0.06] border border-white/[0.14] flex items-center justify-center gap-2 text-sm sm:text-[15px] font-medium text-[#e4dfdd] shrink-0 group-hover:bg-[#e5484d]/15 group-hover:border-[#e5484d]/50 group-hover:text-white transition-colors duration-150 pointer-events-none">
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Revisar</span>
                          </div>
                        )}
                        </div>
                      </ModuleLink>
                    );
                  }

                  // Card Bloqueado
                  return (
                    <div
                      key={mod.id}
                      className="module-fade-item min-h-[76px] sm:h-[82px] rounded-[14px] bg-gradient-to-b from-[rgba(16,15,17,.72)] to-[rgba(20,19,21,.62)] backdrop-blur-[10px] border border-white/[0.05] shadow-[inset_0_-8px_16px_rgba(0,0,0,.3)] px-4 sm:px-5 flex items-center justify-between text-[#a09b9b] cursor-not-allowed hover:border-[#e5484d]/30 hover:translate-x-1 transition-all duration-200"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] rounded-xl bg-gradient-to-br from-[#262327] to-[#1b191c] flex items-center justify-center shrink-0 text-2xl sm:text-3xl font-serif-jp text-[#7f7a7b]">
                          {mod.kana}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-[16px] font-semibold text-[#cfcbca]">
                            {mod.title}
                          </h3>
                          <p className="text-[12px] sm:text-[13px] text-[#a09b9b] truncate mt-0.5">
                            {mod.desc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs sm:text-sm text-[#8e898a] font-medium shrink-0">
                        <Lock className="w-4 h-4 stroke-[1.6]" />
                        <span>Bloqueado</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ========================================================
              COLUNA DIREITA: Painel "Seu Progresso" e "Seus Recordes"
             ======================================================== */}
          <aside className="max-sm:portrait:order-4 lg:col-start-3 lg:row-start-2 w-full rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 shrink-0 self-start animate-up">
            {/* Bloco Superior: Seu Progresso */}
            <div>
              <h3 className="text-[16px] font-semibold text-white tracking-tight">
                Seu Progresso
              </h3>

              {/* Gráfico Donut em SVG com Glow */}
              <div className="relative w-[104px] h-[104px] my-4 mx-auto">
                <svg width="104" height="104" viewBox="0 0 116 116" fill="none" strokeWidth="4">
                  {/* Trilho Circular */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#2a2729"
                    strokeWidth="4"
                    transform="scale(1.16)"
                  />
                  {/* Arco de Progresso em Vermelho #d64045 */}
                  <circle
                    cx="58"
                    cy="58"
                    r="46"
                    fill="transparent"
                    stroke="#d64045"
                    strokeWidth="4.5"
                    strokeDasharray="289"
                    strokeDashoffset={289 - (289 * progressPercent) / 100}
                    strokeLinecap="round"
                    transform="rotate(-90 58 58)"
                    className="transition-all duration-700 ease-out"
                    style={{ filter: 'drop-shadow(0 0 6px rgba(229,72,77,.8))' }}
                  />
                </svg>

                {/* Texto Central do Donut */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[22px] font-semibold text-white tracking-tight">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              {/* Legenda Inferior */}
              <p className="text-[14px] text-[#c4bfbd] text-center font-normal">
                {completedModulesCount} / {moduleTotal} {teacher ? 'módulos liberados' : 'módulos'}
              </p>
            </div>

            {/* Divisor Horizontal */}
            <div className="h-[1px] bg-white/[0.07] my-4" />

            <PersonalRecords modules={stageModules} exercises={EXERCISES} characters={CHARACTERS} bests={exerciseBests} stageSlug={stage.slug} top1Only={true} />
          </aside>
        </div>
      </main>
    </div>
  );
}
