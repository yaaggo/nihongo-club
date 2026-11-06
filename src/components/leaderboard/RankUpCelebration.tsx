'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { ChevronsUp } from 'lucide-react';
import type { Rank } from '@/lib/ranking/config';
import { RANK_UP_TIMELINE } from '@/lib/ranking/timeline';
import { RankEmblem } from './RankEmblem';
import { useRankSequence } from './useRankSequence';
import './RankUpCelebration.css';

const SPARKS = Array.from({ length: 26 }, (_, i) => {
  const angle = i * 2.399963, radius = 110 + (i % 6) * 38;
  return { dx: Math.round(Math.cos(angle) * radius), dy: Math.round(Math.sin(angle) * radius - 36), size: 3 + (i % 3) * 2, delay: (i % 8) * 0.11 };
});

export function Letters({ text, which, prefix = 'ru' }: { text: string; which: 'from' | 'to'; prefix?: 'ru' | 'rd' }) {
  return <span className={`${prefix}-letters`} data-which={which} aria-hidden={which === 'from' ? true : undefined}>
    {Array.from(text).map((char, index) => <span key={index} className={`${prefix}-letter`} style={{ '--i': index } as CSSProperties}>{char === ' ' ? ' ' : char}</span>)}
  </span>;
}

/**
 * Tela de subida de elo: fica à frente da tela atual, com fundo desfocado, e mostra o emblema e o nome se transformando
 * no elo seguinte com brilhos na cor de cada elo. `path` traz todos os elos do trajeto (se a pessoa pulou mais de um,
 * cada evolução é mostrada em sequência). A fanfarra `rankup` segue a mesma linha do tempo da animação (`RANK_UP_TIMELINE`).
 */
export function RankUpCelebration({ path, onClose, forceSound = false }: { path: Rank[]; onClose: () => void; /** Toca mesmo com os sons desligados (teste do admin). */ forceSound?: boolean }) {
  const { phase, from, to, last, done } = useRankSequence(path, RANK_UP_TIMELINE, 'rankup', forceSound);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (done) buttonRef.current?.focus(); }, [done]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && phase === 'settled' && last) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, last, onClose]);

  const title = `${to.romanized} ${to.division}`, fromTitle = `${from.romanized} ${from.division}`;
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
