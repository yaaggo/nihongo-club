'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronsUp } from 'lucide-react';
import type { Rank } from '@/lib/ranking/config';
import { playSfx } from '@/lib/audio/sfx';
import { RankEmblem } from './RankEmblem';
import './RankUpCelebration.css';

type Phase = 'idle' | 'charge' | 'burst' | 'settled';
/** Linha do tempo de cada subida (ms): parado → carrega → explode → assentado. A música dura ~4 s e acompanha esses tempos. */
const T = { charge: 800, burst: 1850, settled: 3300, nextStep: 1500 };
const SPARKS = Array.from({ length: 26 }, (_, i) => {
  const angle = i * 2.399963, radius = 110 + (i % 6) * 38;
  return { dx: Math.round(Math.cos(angle) * radius), dy: Math.round(Math.sin(angle) * radius - 36), size: 3 + (i % 3) * 2, delay: (i % 8) * 0.11 };
});

function Letters({ text, which }: { text: string; which: 'from' | 'to' }) {
  return <span className="ru-letters" data-which={which} aria-hidden={which === 'from' ? true : undefined}>
    {Array.from(text).map((char, index) => <span key={index} className="ru-letter" style={{ '--i': index } as CSSProperties}>{char === ' ' ? ' ' : char}</span>)}
  </span>;
}

/**
 * Tela de subida de elo: fica à frente da tela atual, com fundo desfocado, e mostra o emblema e o nome se transformando
 * no elo seguinte com brilhos na cor de cada elo. `path` traz todos os elos do trajeto (se a pessoa pulou mais de um,
 * cada evolução é mostrada em sequência). Toca a fanfarra `rankup`.
 */
export function RankUpCelebration({ path, onClose, forceSound = false }: { path: Rank[]; onClose: () => void; /** Toca mesmo com os sons desligados (teste do admin). */ forceSound?: boolean }) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const last = step >= path.length - 2;
  const from = path[Math.min(step, path.length - 2)], to = path[Math.min(step + 1, path.length - 1)];

  useEffect(() => { playSfx('rankup', { force: forceSound }); }, [forceSound]);

  useEffect(() => {
    // Passos seguintes (quando houve mais de uma subida) começam já carregando.
    const first = step === 0 ? 0 : -T.charge + 350;
    const timers = [
      setTimeout(() => setPhase('charge'), T.charge + first),
      setTimeout(() => setPhase('burst'), T.burst + first),
      setTimeout(() => setPhase('settled'), T.settled + first),
    ];
    if (!last) timers.push(setTimeout(() => { setStep((value) => value + 1); setPhase('idle'); }, T.burst + first + T.nextStep));
    return () => timers.forEach(clearTimeout);
  }, [step, last]);

  useEffect(() => { if (phase === 'settled' && last) buttonRef.current?.focus(); }, [phase, last]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && phase === 'settled' && last) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, last, onClose]);

  const title = useMemo(() => `${to.romanized} ${to.division}`, [to]);
  const fromTitle = `${from.romanized} ${from.division}`;
  const done = phase === 'settled' && last;
  return <div className="ru-backdrop" role="dialog" aria-modal="true" aria-label={`Você subiu de elo: ${title}`} data-phase={phase}
    style={{ '--from': from.color, '--to': to.color } as CSSProperties} onClick={() => { if (done) onClose(); }}>
    <div className="ru-stage">
      <p className="ru-kicker"><ChevronsUp aria-hidden="true"/>Você subiu de elo!</p>
      <div className="ru-art">
        <div className="ru-rays" aria-hidden="true"/>
        <div className="ru-aura" aria-hidden="true"/>
        <i className="ru-ring" aria-hidden="true"/><i className="ru-ring" aria-hidden="true"/><i className="ru-ring" aria-hidden="true"/>
        <div className="ru-emblem" data-which="from"><RankEmblem rank={from}/></div>
        <div className="ru-emblem" data-which="to"><RankEmblem rank={to}/></div>
        <div className="ru-flash" aria-hidden="true"/>
        <div className="ru-sparks" aria-hidden="true">{SPARKS.map((spark, index) => <i key={index} style={{ '--dx': `${spark.dx}px`, '--dy': `${spark.dy}px`, '--s': `${spark.size}px`, '--d': `${spark.delay}s` } as CSSProperties}/>)}</div>
      </div>
      <h2 className="ru-name"><Letters text={fromTitle} which="from"/><Letters text={title} which="to"/></h2>
      <p className="ru-jp" lang="ja"><Letters text={`${from.japanese} ${from.division}`} which="from"/><Letters text={`${to.japanese} ${to.division}`} which="to"/></p>
      <button ref={buttonRef} type="button" className="ru-continue" onClick={(event) => { event.stopPropagation(); onClose(); }} tabIndex={done ? 0 : -1}>Continuar</button>
    </div>
  </div>;
}
