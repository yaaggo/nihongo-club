'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Settings2, Trophy } from 'lucide-react';
import { moduleRankingHref } from '@/lib/leaderboard/module';
import { learningTitle } from '@/lib/content/presentation';
import { isTeacher } from '@/lib/auth/roles';
import type { Module, Stage, Character, SessionUser } from '@/types';
import { computeStepStates, type JourneyStep } from '@/lib/journey/steps';
import { stepRewardsFor } from '@/lib/journey/rewards';
import { JourneyMap } from './JourneyMap';

interface Props {
  user: SessionUser; isAdmin: boolean; stage: Stage; moduleItem: Module; characters: Character[];
  initialSteps: JourneyStep[]; initialBonusCoords?: [number, number];
  initialModuleUpdates?: { title?: string; description?: string; estimatedMinutes?: number; icon?: string };
  doneStepKeys: string[]; bestTime: string; timedChallengeId?: string;
}
export function InteractiveModuleJourney({ user, isAdmin, stage, moduleItem, characters, initialSteps, initialBonusCoords, initialModuleUpdates, doneStepKeys, bestTime, timedChallengeId }: Props) {
  const teacher = isTeacher(user);
  const done = new Set(teacher ? initialSteps.map(step => step.key) : doneStepKeys);
  const states = computeStepStates(done, isAdmin, initialSteps);
  const rankingHref = moduleRankingHref(stage.slug, moduleItem.id);
  const rewards = stepRewardsFor(moduleItem.id);
  const nodes = initialSteps.map((step) => ({ ...step, title: learningTitle(step.title), rp: teacher ? undefined : rewards[step.key], state: states[step.key], href:
    step.key === 'writing' ? `/stage/${stage.slug}/module/${moduleItem.id}/write` :
    step.key === 'words' ? `/stage/${stage.slug}/module/${moduleItem.id}/words` :
    step.exerciseId ? `/stage/${stage.slug}/exercise/${step.exerciseId}` : `/stage/${stage.slug}/learn/${moduleItem.id}` }));
  const completed = initialSteps.filter((s) => done.has(s.key)).length;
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
        <p lang="ja" className="mt-3 text-sm text-[#9ca3af] font-sans-jp truncate">{characters.map((c) => c.japanese_character).join(' · ')}</p>
        <p className="mt-3 text-sm text-[#b5b0ae]">{teacher ? 'Todas as etapas liberadas pelo cargo de professor.' : `Recorde no desafio final: ${bestTime}`}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {challengeId && <Link href={rankingHref} className="flex items-center gap-2 rounded-xl border border-amber-400/25 px-3 py-2 text-sm text-amber-400"><Trophy size={16}/>Ranking do Modo Tempo</Link>}
          {isAdmin && <Link href={`/admin?module=${moduleItem.id}`} className="flex items-center gap-2 rounded-xl border border-[#b8323c]/40 bg-[#b8323c]/15 px-3 py-2 text-sm text-[#ff9da3]"><Settings2 size={16}/>Gerenciar</Link>}
        </div>
      </div>}
    </div>
    <aside className="max-sm:portrait:hidden relative z-20 lg:mt-8 xl:mt-12 rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] backdrop-blur-md p-5 animate-up">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/stage/${stage.slug}`} className="flex items-center gap-1 text-sm text-[#c4bfbd] hover:text-white"><ChevronLeft size={16}/>Voltar aos módulos</Link>
        {challengeId && <Link href={rankingHref} aria-label={`Ranking Modo Tempo de ${moduleItem.title}`} title="Ranking do Modo Tempo" className="grid place-items-center w-10 h-10 shrink-0 rounded-full ring-1 ring-amber-400/30 text-amber-400 hover:bg-amber-400/10 transition-colors"><Trophy size={18}/></Link>}
      </div>
      <p className="mt-5 text-xs text-[#9ca3af]">Etapa {stage.order_index} · {stage.title}</p>
      <div className="mt-3 flex items-center gap-4">
        <span className={`w-[68px] h-[68px] shrink-0 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08] grid place-items-center font-sans-jp font-bold whitespace-nowrap ${[...moduleIcon].length > 1 ? 'text-[26px]' : 'text-[38px]'}`} lang="ja">{moduleIcon}</span>
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-semibold leading-tight [text-wrap:balance]">{moduleItem.title}</h1>
          <p lang="ja" className="mt-1 text-sm text-[#9ca3af] font-sans-jp truncate" title={characters.map((c) => c.japanese_character).join(' · ')}>{characters.map((c) => c.japanese_character).join(' · ')}</p></div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-[#b5b0ae]">{moduleItem.description}</p>
      <div className="mt-5 text-sm text-[#b5b0ae]"><div className="flex justify-between"><span>{teacher ? 'Acesso de professor' : 'Seu progresso'}</span><span className="tabular-nums">{completed}/{initialSteps.length}</span></div><div className="h-1.5 mt-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[#b8323c]" style={{width: `${initialSteps.length ? completed / initialSteps.length * 100 : 0}%`}}/></div>{!teacher && <p className="mt-4 text-[#9ca3af]">Recorde no desafio final: {bestTime}</p>}</div>
      {isAdmin && <Link href={`/admin?module=${moduleItem.id}`} className="mt-5 flex items-center justify-center gap-2 rounded-xl ring-1 ring-[#b8323c]/40 bg-[#b8323c]/15 p-3 text-sm text-[#ff9da3]"><Settings2 size={16}/>Gerenciar este módulo</Link>}
    </aside>
    <section className="min-h-0 relative"><div className="journey-intro hidden lg:block absolute left-0 top-3 xl:top-8 z-10 max-w-[min(560px,46%)] pointer-events-none select-none" aria-hidden="false">
      <p className="text-[12px] xl:text-[13px] tracking-[.28em] text-[#e5484d] font-medium">— JORNADA DE APRENDIZADO —</p>
      <h2 className="mt-3 text-[clamp(30px,3.4vw,54px)] font-bold leading-[1.08] text-[#e5e7eb] [text-wrap:balance]">Sua jornada até o <span className="text-[#f0494e]">Monte Fuji</span></h2>
      <p className="mt-4 text-[clamp(14px,1.3vw,19px)] leading-relaxed text-[#9ca3af] max-w-[460px]">{teacher ? 'Abra qualquer etapa para consultar o conteúdo ou praticar.' : 'Conclua as etapas e chegue ao portão Tori para finalizar o módulo.'}</p>
    </div><JourneyMap nodes={nodes} bonus={challengeId ? { href: `/stage/${stage.slug}/challenge/${challengeId}`, unlocked: isAdmin || states.summit === 'completed', coords: initialBonusCoords } : undefined}/></section>
  </main>;
}
