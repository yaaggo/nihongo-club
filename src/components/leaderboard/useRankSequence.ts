'use client';
import { useEffect, useState } from 'react';
import { playSfx, type SfxName } from '@/lib/audio/sfx';
import type { Rank } from '@/lib/ranking/config';
import type { RankTimeline } from '@/lib/ranking/timeline';

export type RankPhase = 'idle' | 'charge' | 'burst' | 'settled';

/**
 * Conduz as telas de subida/descida de elo: parado → carrega → clímax (o emblema troca) → assentado, nos tempos da `timeline`
 * (a mesma da música). Se `path` tem mais de dois elos, cada evolução é mostrada em sequência; as seguintes já começam carregando
 * e a música delas começa nesse ponto. A música de cada evolução toca junto do início da sua animação.
 */
export function useRankSequence(path: Rank[], timeline: RankTimeline, sound: SfxName, forceSound: boolean) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<RankPhase>('idle');
  const last = step >= path.length - 2;
  const from = path[Math.min(step, path.length - 2)], to = path[Math.min(step + 1, path.length - 1)];

  useEffect(() => {
    // Evoluções seguintes não têm o tempo "parado": começam já carregando (350 ms antes da carga).
    const skip = step === 0 ? 0 : timeline.charge - 350;
    playSfx(sound, { force: forceSound, offset: skip / 1000 });
    const timers = [
      setTimeout(() => setPhase('charge'), timeline.charge - skip),
      setTimeout(() => setPhase('burst'), timeline.burst - skip),
      setTimeout(() => setPhase('settled'), timeline.settled - skip),
    ];
    if (!last) timers.push(setTimeout(() => { setStep((value) => value + 1); setPhase('idle'); }, timeline.burst - skip + timeline.nextStep));
    return () => timers.forEach(clearTimeout);
  }, [step, last, timeline, sound, forceSound]);

  return { step, phase, last, from, to, done: phase === 'settled' && last };
}
