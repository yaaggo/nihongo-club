import type { CSSProperties } from 'react';

/** Quem sobe: a posição vai de 0 (base) a `stages` (topo); fração = quanto já andou na fase atual. */
export interface Climber { id: string; name: string; color: string; position: number; ghost?: boolean }

/** Pontos da trilha (em % da área): base embaixo à esquerda, um checkpoint por fase e o topo do Fuji à direita. */
const NODES = [[4, 86], [21, 72], [39, 61], [57, 47], [75, 33], [94, 13]] as const;

function pointAt(position: number, stages: number): { x: number; y: number } {
  const scaled = Math.max(0, Math.min(stages, position)) / stages * (NODES.length - 1);
  const i = Math.min(NODES.length - 2, Math.floor(scaled)), f = scaled - i;
  const [x0, y0] = NODES[i], [x1, y1] = NODES[i + 1];
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f };
}

interface Props {
  stages: number;
  /** Cor de quem ganhou cada checkpoint (null = ainda não decidido; 'tie' = empate). */
  owners: (string | 'tie' | null)[];
  /** Fase em andamento (1…stages), para destacar o próximo checkpoint. */
  current: number;
  climbers: Climber[];
}

/**
 * A escalada: a trilha sobe a montanha passando pelos checkpoints. Cada trecho ganho fica na cor de quem chegou
 * primeiro; as bandeiras andam suavemente conforme cada um digita (posição contínua, não só por fase).
 */
export function KanaClimbTrack({ stages, owners, current, climbers }: Props) {
  const nodes = NODES.slice(0, stages + 1);
  return <div className="kc-track" aria-hidden="true">
    <svg className="kc-track-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <polygon className="kc-mountain" points="0,100 18,82 34,70 50,52 63,40 78,26 90,12 94,9 98,12 100,14 100,100" />
      {nodes.slice(0, -1).map(([x0, y0], i) => {
        const [x1, y1] = nodes[i + 1], owner = owners[i];
        const color = owner && owner !== 'tie' ? owner : undefined;
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} vectorEffect="non-scaling-stroke"
          className={`kc-segment ${color ? 'is-won' : owner === 'tie' ? 'is-tie' : i + 1 === current ? 'is-current' : ''}`} style={color ? { stroke: color } : undefined} />;
      })}
    </svg>
    {nodes.map(([x, y], i) => {
      const owner = i === 0 ? null : owners[i - 1];
      const style = { left: `${x}%`, top: `${y}%`, ...(owner && owner !== 'tie' ? { '--owner': owner } : {}) } as CSSProperties;
      return <span key={i} className={`kc-node ${i === 0 ? 'is-base' : ''} ${i === nodes.length - 1 ? 'is-summit' : ''} ${owner && owner !== 'tie' ? 'is-won' : ''} ${owner === 'tie' ? 'is-tie' : ''} ${i === current && !owner ? 'is-next' : ''}`} style={style}>
        {i === nodes.length - 1 ? <b lang="ja">頂</b> : i > 0 ? <small>{i}</small> : null}
      </span>;
    })}
    {climbers.map((climber, n) => {
      const p = pointAt(climber.position, stages);
      // duas bandeiras no mesmo ponto: a segunda fica um pouco ao lado
      const close = climbers.some((other, m) => m < n && Math.abs(pointAt(other.position, stages).x - p.x) < 2.2);
      return <span key={climber.id} className={`kc-flag ${climber.ghost ? 'is-ghost' : ''}`}
        style={{ left: `${p.x}%`, top: `${p.y}%`, '--flag': climber.color, '--shift': close ? '14px' : '0px', '--lift': close ? '-18px' : '0px' } as CSSProperties}>
        <svg viewBox="0 0 24 32" width="22" height="30"><path d="M4 2v28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><path d="M5 3h15l-4 5 4 5H5z" fill="var(--flag)" /></svg>
        <i>{climber.name}</i>
      </span>;
    })}
  </div>;
}
