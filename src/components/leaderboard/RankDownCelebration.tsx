'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { ChevronsDown } from 'lucide-react';
import type { Rank } from '@/lib/ranking/config';
import { RANK_DOWN_TIMELINE } from '@/lib/ranking/timeline';
import { RankEmblem } from './RankEmblem';
import { Letters } from './RankUpCelebration';
import { useRankSequence } from './useRankSequence';
import './RankDownCelebration.css';

/** Estilhaços do emblema: posição, queda e giro fixos (nada aleatório, para a tela ser igual em toda renderização). */
const SHARDS = Array.from({ length: 16 }, (_, i) => {
  const angle = i * 2.399963 + 0.6, radius = 30 + (i % 5) * 22;
  return { x: Math.round(Math.cos(angle) * radius), y: Math.round(Math.sin(angle) * radius * 0.7), fall: 150 + (i % 6) * 38, spin: (i % 2 ? 1 : -1) * (40 + (i % 5) * 28), size: 10 + (i % 4) * 5, delay: (i % 5) * 0.05 };
});
const ASH = Array.from({ length: 14 }, (_, i) => ({ left: 8 + ((i * 37) % 84), delay: (i % 7) * 0.5, duration: 4 + (i % 4), size: 2 + (i % 3) }));
const CRACKS = ['M50 6 L45 26 L55 40 L46 56 L54 72 L48 94', 'M45 26 L28 34 L18 52', 'M55 40 L74 44 L86 62', 'M46 56 L34 74 L26 90', 'M54 72 L68 82 L76 96'];

/**
 * Tela de descida de elo: mesma moldura da subida, mas fria e silenciosa — o emblema antigo treme e trinca, quebra no clímax
 * (que cai junto com o impacto da música), os estilhaços caem e o elo novo, mais baixo, surge apagado. `path` vai do elo antigo ao novo
 * (de cima para baixo); a música `rankdown` segue `RANK_DOWN_TIMELINE`.
 */
export function RankDownCelebration({ path, onClose, forceSound = false }: { path: Rank[]; onClose: () => void; forceSound?: boolean }) {
  const { phase, from, to, last, done } = useRankSequence(path, RANK_DOWN_TIMELINE, 'rankdown', forceSound);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (done) buttonRef.current?.focus(); }, [done]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && phase === 'settled' && last) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, last, onClose]);

  const title = `${to.romanized} ${to.division}`, fromTitle = `${from.romanized} ${from.division}`;
  return <div className="rd-backdrop" role="dialog" aria-modal="true" aria-label={`Você desceu de elo: ${title}`} data-phase={phase}
    style={{ '--from': from.color, '--to': to.color } as CSSProperties} onClick={() => { if (done) onClose(); }}>
    <div className="rd-ash" aria-hidden="true">{ASH.map((ash, index) => <i key={index} style={{ left: `${ash.left}%`, '--s': `${ash.size}px`, '--d': `${ash.delay}s`, '--t': `${ash.duration}s` } as CSSProperties}/>)}</div>
    <div className="rd-stage">
      <p className="rd-kicker"><ChevronsDown aria-hidden="true"/>Você desceu de elo</p>
      <div className="rd-art">
        <div className="rd-aura" aria-hidden="true"/>
        <i className="rd-ring" aria-hidden="true"/>
        <div className="rd-emblem" data-which="from"><RankEmblem rank={from}/></div>
        <svg className="rd-cracks" viewBox="0 0 100 100" aria-hidden="true">{CRACKS.map((d, index) => <path key={index} d={d} pathLength={1} style={{ '--n': index } as CSSProperties}/>)}</svg>
        <div className="rd-half" data-side="l" aria-hidden="true"><RankEmblem rank={from}/></div>
        <div className="rd-half" data-side="r" aria-hidden="true"><RankEmblem rank={from}/></div>
        <div className="rd-shards" aria-hidden="true">{SHARDS.map((shard, index) => <i key={index} style={{ '--x': `${shard.x}px`, '--y': `${shard.y}px`, '--fall': `${shard.fall}px`, '--spin': `${shard.spin}deg`, '--s': `${shard.size}px`, '--d': `${shard.delay}s` } as CSSProperties}/>)}</div>
        <div className="rd-emblem" data-which="to"><RankEmblem rank={to}/></div>
        <div className="rd-flash" aria-hidden="true"/>
      </div>
      <h2 className="rd-name"><Letters prefix="rd" text={fromTitle} which="from"/><Letters prefix="rd" text={title} which="to"/></h2>
      <p className="rd-jp" lang="ja"><Letters prefix="rd" text={`${from.japanese} ${from.division}`} which="from"/><Letters prefix="rd" text={`${to.japanese} ${to.division}`} which="to"/></p>
      <p className="rd-hint">Conclua atividades para recuperar seu elo.</p>
      <button ref={buttonRef} type="button" className="rd-continue" onClick={(event) => { event.stopPropagation(); onClose(); }} tabIndex={done ? 0 : -1}>Continuar</button>
    </div>
  </div>;
}
