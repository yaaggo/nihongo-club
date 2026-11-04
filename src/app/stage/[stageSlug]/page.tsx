import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getAllUserStats, getStoredSteps } from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import { isModuleUnlocked, getCompletedSteps } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { getUserExerciseBest } from '@/lib/db';
import { PersonalRecords } from '@/components/leaderboard/PersonalRecords';
import { SilabarioGuideView } from '@/components/stage/SilabarioGuideView';
import { Petals } from '@/components/ui/Petals';
import { StageEmblem } from '@/components/stage/StageEmblem';
import { SilabarioModalTrigger } from '@/components/stage/SilabarioModalTrigger';
import {
  Lock,
  ChevronRight,
  Play,
  LayoutGrid,
} from 'lucide-react';

interface HiraganaModuleItem {
  id: string;
  slug: string;
  kana: string;
  title: string;
  desc: string;
  charCount?: number;
  isUnlocked: boolean;
}

export default async function StagePage({
  params,
}: {
  params: Promise<{ stageSlug: string }>;
}) {
  const user = await getCurrentUser();
  const { STAGES, MODULES, CHARACTERS, EXERCISES, WORDS } = await getContent();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug } = await params;
  const isSilabario = stageSlug === 'silabario';
  const hiraganaStage = STAGES.find((s) => s.slug === 'hiragana') || STAGES[0];

  const stage = isSilabario
    ? {
        id: 'silabario',
        slug: 'silabario',
        title: 'Silabário',
        description: 'Aprenda e memorize as combinações de sílabas e palavras do japonês.',
        order_index: 0,
        is_available: true,
      }
    : STAGES.find((s) => s.slug === stageSlug);

  if (!stage || !stage.is_available) {
    notFound();
  }

  const { exerciseBests, completedExerciseIds } = await getAllUserStats(user.id);

  // Módulos base para o estágio atual ou Hiragana para o Silabário
  const baseStageId = isSilabario ? hiraganaStage.id : stage.id;
  const stageModules = MODULES.filter((m) => m.stage_id === baseStageId).sort((a,b) => a.order_index - b.order_index);

  // Progresso em Hiragana
  const availableExercises = EXERCISES.filter((e) => e.is_available && MODULES.some((m) => m.id === e.module_id && m.stage_id === baseStageId && m.is_available));
  const completedSet = new Set([...(completedExerciseIds || []), ...Object.keys(exerciseBests)]);
  const completedCount = availableExercises.filter((e) => completedSet.has(e.id)).length;
  const progressPercent = Math.min(100, Math.max(0, Math.round((completedCount / Math.max(1, availableExercises.length)) * 100)));

  const moduleProgressData = await Promise.all(
    stageModules.map(async (mod) => {
      const isUnlocked = mod.is_available && (await isModuleUnlocked(user.id, mod.id));
      const done = isUnlocked ? await getCompletedSteps(user.id, mod.id) : new Set<string>();
      const { steps } = await getPersistedJourneyConfig(mod.id);
      const final = steps.find((s) => s.key === 'summit');
      const isSummitDone = final?.exerciseId ? (await getUserExerciseBest(user.id, final.exerciseId)) != null : false;
      return {
        id: mod.id,
        slug: mod.slug,
        title: mod.title,
        desc: mod.description,
        kana: CHARACTERS.find((c) => c.module_id === mod.id)?.japanese_character || '学',
        charCount: CHARACTERS.filter((c) => c.module_id === mod.id).length,
        isUnlocked,
        isSummitDone,
        hasSeenChars: isUnlocked && (done.has('learn') || done.size > 0 || mod.order_index === 1),
        hasLearnedWords: isUnlocked && (done.has('words') || done.has('words_speedrun') || isSummitDone),
      };
    })
  );

  const completedModulesCount = moduleProgressData.filter((m) => m.isSummitDone).length;
  const modules: HiraganaModuleItem[] = moduleProgressData.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
    desc: m.desc,
    kana: m.kana,
    charCount: m.charCount,
    isUnlocked: m.isUnlocked,
  }));

  const seenKanas = Array.from(
    new Set(
      moduleProgressData
        .filter((m) => m.hasSeenChars)
        .flatMap((m) => CHARACTERS.filter((c) => c.module_id === m.id).map((c) => c.japanese_character))
    )
  );

  const learnedWords = WORDS.filter((w) =>
    moduleProgressData.some((m) => m.hasLearnedWords && m.id === w.module_id)
  );

  // A consulta acompanha as etapas realmente vistas, inclusive antes do desafio final.
  const referenceProgress = await Promise.all(MODULES.map(async (mod) => ({
    id: mod.id,
    steps: await getStoredSteps(user.id, mod.id),
    hasExerciseProgress: EXERCISES.some((exercise) => exercise.module_id === mod.id && completedSet.has(exercise.id)),
  })));
  const learnedCharacterModules = new Set(referenceProgress
    .filter((mod) => mod.steps.includes('learn') || mod.hasExerciseProgress).map((mod) => mod.id));
  const learnedWordModuleIds = referenceProgress
    .filter((mod) => mod.steps.includes('words') || mod.steps.includes('words_tutorial') ||
      EXERCISES.some((exercise) => exercise.module_id === mod.id && exercise.exercise_type === 'word' && completedSet.has(exercise.id)))
    .map((mod) => mod.id);
  const seenCharacters = [...new Set(CHARACTERS.filter((character) => learnedCharacterModules.has(character.module_id))
    .map((character) => character.japanese_character))];

  return (
    <div className="relative min-h-screen text-[#f2f0ee] font-sans flex flex-col">
      <Petals />

      {/* Top Navbar com navegação rápida */}
      <Navbar user={user} />

      {/* Layout Desktop Single-Viewport (Sem Scroll na Janela inteira) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-4 flex flex-col overflow-visible">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_300px] xl:grid-cols-[300px_1fr_316px] gap-6 lg:gap-7 items-stretch flex-1 min-h-0 overflow-visible lg:grid-rows-[auto_minmax(0,1fr)]">

          {/* ========================================================
              COLUNA ESQUERDA: Sidebar de Etapas
             ======================================================== */}
          <aside className="lg:col-start-1 lg:row-start-1 lg:row-span-2 w-full h-full rounded-t-[22px] rounded-b-none border border-b-0 border-white/[0.06] bg-gradient-to-b from-[rgba(14,13,15,.6)] via-[rgba(10,9,11,.68)] to-[rgba(5,5,7,.82)] backdrop-blur-[16px] shadow-[0_20px_60px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between shrink-0 animate-up">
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
                {/* 1. Item Hiragana (Ativa quando stageSlug === 'hiragana') */}
                {!isSilabario && stage.slug === 'hiragana' ? (
                  <div
                    className="h-[56px] rounded-xl px-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_8px_28px_rgba(190,40,45,.3)] bg-gradient-to-r from-[rgba(200,58,62,.95)] via-[rgba(125,34,38,.9)] to-[rgba(70,24,28,.85)] text-white select-none"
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
                        {completedModulesCount} / {stageModules.length}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white stroke-[2.4]" />
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/stage/hiragana"
                    className="h-[56px] rounded-xl px-4 flex items-center justify-between bg-gradient-to-b from-[rgba(16,15,18,.75)] to-[rgba(22,20,24,.6)] border border-white/[0.06] text-[#d4cfce] hover:text-white hover:border-[#e5484d]/40 hover:bg-[#201013]/60 hover:translate-x-1 transition-all duration-200 group"
                  >
                    <div className="flex items-center gap-3">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        className="text-[#a09b9b] group-hover:text-[#ff787d] transition-colors"
                      >
                        <path d="M2.5 5.5c3 1.2 16 1.2 19 0M5 9.5h14M7 5.5v15M17 5.5v15M12 6v3.5" />
                      </svg>
                      <span className="text-[15px] font-medium tracking-wide">Hiragana</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-[#a09b9b] font-normal font-mono group-hover:text-white">
                        {completedModulesCount} / {stageModules.length}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#8e898a] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                )}

                {/* 2. Item Bloqueado (Katakana) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Katakana</span>
                </div>

                {/* 3. Item Silabário (Ativo quando isSilabario, conforme mockup) */}
                {isSilabario ? (
                  <div
                    className="h-[56px] rounded-xl px-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_8px_28px_rgba(190,40,45,.3)] bg-gradient-to-r from-[rgba(200,58,62,.95)] via-[rgba(125,34,38,.9)] to-[rgba(70,24,28,.85)] text-white select-none"
                  >
                    <div className="flex items-center gap-3">
                      <LayoutGrid className="w-5 h-5 text-white" />
                      <span className="text-[15px] font-semibold tracking-wide">Silabário</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white stroke-[2.4]" />
                  </div>
                ) : (
                  <Link
                    href="/stage/silabario"
                    className="h-[56px] rounded-xl px-4 flex items-center justify-between bg-gradient-to-b from-[rgba(16,15,18,.75)] to-[rgba(22,20,24,.6)] border border-white/[0.06] text-[#d4cfce] hover:text-white hover:border-[#e5484d]/40 hover:bg-[#201013]/60 hover:translate-x-1 transition-all duration-200 group"
                  >
                    <div className="flex items-center gap-3">
                      <LayoutGrid className="w-5 h-5 text-[#a09b9b] group-hover:text-[#ff787d] transition-colors" />
                      <span className="text-[15px] font-medium tracking-wide">Silabário</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8e898a] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </Link>
                )}

                {/* 4. Item Bloqueado (Vocabulário) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Vocabulário</span>
                </div>

                {/* 5. Item Bloqueado (Gramática) */}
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
              RENDERIZAÇÃO CONDICIONAL: SILABÁRIO vs ETAPAS NORMAIS
             ======================================================== */}
          {isSilabario ? (
            <SilabarioGuideView
              seenKanas={seenKanas}
              learnedWords={learnedWords}
              stageModules={stageModules}
              completedModulesCount={completedModulesCount}
            />
          ) : (
            <>
              {/* COLUNA CENTRAL: Cabeçalho da Etapa + Lista de Módulos */}
              <div className="lg:col-start-2 lg:col-span-2 lg:row-start-1 shrink-0 overflow-visible">
                <div className="flex items-center gap-5 sm:gap-6 mb-3 overflow-visible">
                  <StageEmblem size={114} alt={stage.title} imageSrc="/images/stage-hiragana-emblem.webp" />

                  {/* Bloco de Informações da Etapa */}
                  <div className="flex-1 min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#6b1d21] text-red-200 text-xs font-medium tracking-wide animate-up">
                      Etapa {stage.order_index}
                    </span>

                    <h1 className="text-3xl sm:text-[40px] font-bold text-white tracking-tight mt-0.5 leading-tight animate-up">
                      {stage.title}
                    </h1>

                    <p className="text-sm sm:text-[16px] text-[#d0cbc9] mt-0.5 leading-snug animate-up">
                      {stage.description}
                    </p>
                  </div>
                </div>
              </div>

              {/* Lista Scrollável de Módulos */}
              <section className="lg:col-start-2 lg:row-start-2 flex flex-col min-h-0 min-w-0 animate-up">
                <div className="rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 flex flex-col flex-1 min-h-0 overflow-hidden">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] shrink-0 mb-3">
                    <h2 className="text-[17px] font-semibold text-white tracking-tight">
                      Módulos
                    </h2>
                    <span className="text-[13px] text-[#a09b9b] font-normal">
                      {completedModulesCount} de {stageModules.length} concluídos
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-1 module-fade-list">
                    {modules.map((mod) => {
                      if (mod.isUnlocked) {
                        return (
                          <Link
                            key={mod.id}
                            href={`/stage/${stage.slug}/module/${mod.slug}`}
                            className="module-fade-item min-h-[76px] sm:h-[82px] rounded-[14px] bg-gradient-to-b from-[rgba(25,23,26,.88)] to-[rgba(18,17,19,.78)] backdrop-blur-[10px] border border-white/[0.09] shadow-[0_8px_20px_rgba(0,0,0,.45)] px-4 sm:px-5 flex items-center justify-between hover:border-[#e5484d]/60 hover:bg-[#201013]/90 hover:translate-x-1.5 transition-all duration-200 group"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] rounded-xl bg-gradient-to-br from-[#e5484d] to-[#8f181d] flex items-center justify-center shrink-0 text-2xl sm:text-3xl font-serif-jp text-white shadow-[0_4px_16px_rgba(229,72,77,.4)] group-hover:scale-105 transition-transform duration-200">
                                {mod.kana}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-sm sm:text-[16px] font-semibold text-white group-hover:text-red-100 transition-colors">
                                  {mod.title}
                                </h3>
                                <p className="text-[12px] sm:text-[13px] text-[#b3aeac] truncate mt-0.5">
                                  {mod.desc}
                                </p>
                              </div>
                            </div>

                            <div className="w-full sm:w-[145px] h-[46px] sm:h-[50px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] overflow-hidden flex items-center justify-center gap-2 text-sm sm:text-[15px] font-semibold text-white relative animate-pulse-btn group-hover:scale-[1.03] transition-transform duration-150 shadow-lg shrink-0 pointer-events-none">
                              <div className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
                              <Play className="w-4 h-4 fill-white" />
                              <span>Continuar</span>
                            </div>
                          </Link>
                        );
                      }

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

              {/* COLUNA DIREITA: Painel "Seu Progresso" e "Seus Recordes" */}
              <aside className="lg:col-start-3 lg:row-start-2 w-full rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 shrink-0 self-start animate-up">
                <div>
                  <h3 className="text-[16px] font-semibold text-white tracking-tight">
                    Seu Progresso
                  </h3>

                  <div className="relative w-[104px] h-[104px] my-4 mx-auto">
                    <svg width="104" height="104" viewBox="0 0 116 116" fill="none" strokeWidth="4">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="#2a2729"
                        strokeWidth="4"
                        transform="scale(1.16)"
                      />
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

                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-[22px] font-semibold text-white tracking-tight">
                        {progressPercent}%
                      </span>
                    </div>
                  </div>

                  <p className="text-[14px] text-[#c4bfbd] text-center font-normal">
                    {completedModulesCount} / {stageModules.length} módulos
                  </p>
                </div>

                <div className="h-[1px] bg-white/[0.07] my-4" />

                <PersonalRecords
                  modules={stageModules}
                  exercises={EXERCISES}
                  characters={CHARACTERS}
                  bests={exerciseBests}
                  stageSlug={stage.slug}
                  top1Only={true}
                />
              </aside>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
