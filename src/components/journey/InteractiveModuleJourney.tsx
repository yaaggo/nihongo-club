'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Settings2, Trophy, Volume2 } from 'lucide-react';
import { moduleRankingHref } from '@/lib/leaderboard/module';
import { learningTitle } from '@/lib/content/presentation';
import type { Module, Stage, Character, SessionUser } from '@/types';
import { computeStepStates, type JourneyStep } from '@/lib/journey/steps';
import { stepRewardsFor } from '@/lib/journey/rewards';
import { JourneyMap } from './JourneyMap';
import { playJapaneseText } from '@/lib/audio/speech';

interface Props {
  user: SessionUser; isAdmin: boolean; stage: Stage; moduleItem: Module; characters: Character[];
  initialSteps: JourneyStep[]; initialBonusCoords?: [number, number];
  initialModuleUpdates?: { title?: string; description?: string; estimatedMinutes?: number; icon?: string };
  doneStepKeys: string[]; bestTime: string; timedChallengeId?: string;
}
export function InteractiveModuleJourney({ isAdmin, stage, moduleItem, characters, initialSteps, initialBonusCoords, initialModuleUpdates, doneStepKeys, bestTime, timedChallengeId }: Props) {
  const states = computeStepStates(new Set(doneStepKeys), isAdmin, initialSteps);
  const rankingHref = moduleRankingHref(stage.slug, moduleItem.id);
  const rewards = stepRewardsFor(moduleItem.id);
  const nodes = initialSteps.map((step) => ({ ...step, title: learningTitle(step.title), rp: rewards[step.key], state: states[step.key], href:
    step.key === 'writing' ? `/stage/${stage.slug}/module/${moduleItem.id}/write` :
    step.key === 'words' ? `/stage/${stage.slug}/module/${moduleItem.id}/words` :
    step.exerciseId ? `/stage/${stage.slug}/exercise/${step.exerciseId}` : `/stage/${stage.slug}/learn/${moduleItem.id}` }));
  const completed = initialSteps.filter((s) => doneStepKeys.includes(s.key)).length;
  const challengeId = timedChallengeId;
  // Celular em pé: o painel lateral vira um mini bloco no alto, que abre e fecha.
  const [miniOpen, setMiniOpen] = useState(false);
  const moduleIcon = initialModuleUpdates?.icon || characters[0]?.japanese_character || '学';
  return <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-6 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 lg:gap-10 items-start overflow-y-auto">
    {/* Celular em pé: só um quadradinho no canto, para não cobrir o mapa; ao tocar, abre os detalhes do módulo. */}
    <div className="hidden max-sm:portrait:block relative z-30 w-fit">
      <button type="button" onClick={() => setMiniOpen(open => !open)} aria-expanded={miniOpen} aria-controls="journey-mini-details"
        aria-label={miniOpen ? 'Fechar detalhes do módulo' : `Abrir detalhes do módulo ${moduleItem.title}`}
        className={`grid place-items-center w-12 h-12 rounded-xl border backdrop-blur-xl shadow-xl font-serif-jp whitespace-nowrap transition-colors ${miniOpen ? 'border-[#e5484d]/60 bg-[#3a1a1e]/95' : 'border-white/15 bg-[rgba(14,13,15,.82)]'} ${[...moduleIcon].length > 1 ? 'text-[17px]' : 'text-[26px]'}`}>{moduleIcon}</button>
      {miniOpen && <div id="journey-mini-details" className="absolute left-0 top-full mt-2 w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-gradient-to-b from-[rgba(14,13,15,.95)] to-[rgba(8,8,10,.97)] backdrop-blur-xl shadow-2xl p-4">
        <Link href={`/stage/${stage.slug}`} className="flex items-center gap-1 text-sm text-[#c4bfbd] hover:text-white"><ChevronLeft size={16}/>Voltar aos módulos</Link>
        <p className="mt-4 text-xs text-[#b5b0ae]">Etapa {stage.order_index} · {stage.title}</p>
        <h1 className="mt-1 text-xl font-semibold">{moduleItem.title}</h1>
        <div className="mt-3 flex items-center gap-3"><span className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden"><span className="block h-full bg-[#b8323c]" style={{ width: `${initialSteps.length ? completed / initialSteps.length * 100 : 0}%` }}/></span><span className="text-xs text-[#c4bfbd] tabular-nums">{completed}/{initialSteps.length}</span></div>
        <p className="mt-3 text-sm leading-relaxed text-[#cfcac8]">{moduleItem.description}</p>
        <div className="flex flex-wrap gap-2 my-4">{characters.map((c) => <button key={c.id} onClick={() => playJapaneseText(c.japanese_character)} aria-label={`Ouvir ${c.romaji}`} className="rounded-xl border border-white/10 px-3 py-2 text-xl hover:bg-white/10">{c.japanese_character}<Volume2 size={10} className="mx-auto mt-1 opacity-50"/></button>)}</div>
        <p className="text-sm text-[#b5b0ae]">Recorde no desafio final: {bestTime}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {challengeId && <Link href={rankingHref} className="flex items-center gap-2 rounded-xl border border-amber-400/25 px-3 py-2 text-sm text-amber-400"><Trophy size={16}/>Ranking do Modo Tempo</Link>}
          {isAdmin && <Link href={`/admin?module=${moduleItem.id}`} className="flex items-center gap-2 rounded-xl border border-[#b8323c]/40 bg-[#b8323c]/15 px-3 py-2 text-sm text-[#ff9da3]"><Settings2 size={16}/>Gerenciar</Link>}
        </div>
      </div>}
    </div>
    <aside className="max-sm:portrait:hidden relative z-20 lg:mt-8 xl:mt-12 rounded-3xl border border-white/10 bg-gradient-to-b from-[rgba(14,13,15,.92)] to-[rgba(8,8,10,.96)] backdrop-blur-xl shadow-2xl p-5 animate-up">
      <Link href={`/stage/${stage.slug}`} className="flex items-center gap-1 text-sm text-[#c4bfbd] hover:text-white"><ChevronLeft size={16}/>Voltar aos módulos</Link>
      <p className="mt-6 text-xs text-[#b5b0ae]">Etapa {stage.order_index} · {stage.title}</p>
      <div className="mt-5 flex items-center gap-4">
        {(() => { const icon = initialModuleUpdates?.icon || characters[0]?.japanese_character || '学'; return <span className={`w-[76px] h-[76px] shrink-0 rounded-2xl bg-gradient-to-br from-[#4a2226] to-[#242126] grid place-items-center font-serif-jp whitespace-nowrap ${[...icon].length > 1 ? 'text-[30px] tracking-tight' : 'text-[44px]'}`}>{icon}</span>; })()}
        <div className="flex-1"><h1 className="text-2xl font-semibold">{moduleItem.title}</h1></div>
        {challengeId && <Link href={rankingHref} aria-label={`Ranking Modo Tempo de ${moduleItem.title}`} title="Ranking do Modo Tempo" className="rounded-xl border border-amber-400/20 p-3 text-amber-400 hover:bg-amber-400/10 transition-colors"><Trophy size={22}/></Link>}
      </div>
      <p className="mt-5 text-sm leading-relaxed text-[#b5b0ae]">{moduleItem.description}</p>
      <div className="flex flex-wrap gap-2 my-5">{characters.map((c) => <button key={c.id} onClick={() => playJapaneseText(c.japanese_character)} aria-label={`Ouvir ${c.romaji}`} className="group rounded-xl border border-white/10 px-3 py-2 text-xl hover:bg-white/10">{c.japanese_character}<Volume2 size={10} className="mx-auto mt-1 opacity-50"/></button>)}</div>
      <div className="border-t border-white/10 pt-4 text-sm text-[#b5b0ae]"><div className="flex justify-between"><span>Seu progresso</span><span>{completed}/{initialSteps.length}</span></div><div className="h-1.5 mt-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[#b8323c]" style={{width: `${initialSteps.length ? completed / initialSteps.length * 100 : 0}%`}}/></div><p className="mt-4">Recorde no desafio final: {bestTime}</p></div>
      {isAdmin && <Link href={`/admin?module=${moduleItem.id}`} className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#b8323c]/40 bg-[#b8323c]/15 p-3 text-sm text-[#ff9da3]"><Settings2 size={16}/>Gerenciar este módulo</Link>}
    </aside>
    <section className="min-h-0"><JourneyMap nodes={nodes} bonus={challengeId ? { href: `/stage/${stage.slug}/challenge/${challengeId}`, unlocked: isAdmin || states.summit === 'completed', coords: initialBonusCoords } : undefined}/></section>
  </main>;
}
