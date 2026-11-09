'use client';

import { useEffect, useMemo, useRef, type CSSProperties } from 'react';

/** Quem sobe: a posição vai de 0 (base) a `stages` (topo); a fração é quanto já andou na fase atual. */
export interface Climber { id: string; name: string; color: string; position: number; ghost?: boolean; trail?: boolean }

const W = 1000, H = 150;
/** Checkpoints (base + um por fase): sobem da esquerda para a direita, com pequenos desníveis. */
const NODES: [number, number][] = [[24, 128], [214, 112], [402, 94], [598, 72], [786, 54], [972, 24]];
/** Desvios (em altura) dos dois pontos intermediários de cada trecho: deixam a trilha "errática", como um caminho de montanha. */
const WIGGLE: [number, number][] = [[-16, 12], [10, -15], [-13, 9], [14, -11], [-12, 13]];

type Pt = [number, number];
/** Pontos da trilha inteira: base, 2 desvios, checkpoint 1, 2 desvios, checkpoint 2… */
function trailPoints(stages: number): Pt[] {
  const nodes = NODES.slice(0, stages + 1);
  const out: Pt[] = [];
  nodes.forEach(([x, y], i) => {
    out.push([x, y]);
    if (i === nodes.length - 1) return;
    const [nx, ny] = nodes[i + 1], [w1, w2] = WIGGLE[i % WIGGLE.length];
    out.push([x + (nx - x) / 3, y + (ny - y) / 3 + w1], [x + (nx - x) * 2 / 3, y + (ny - y) * 2 / 3 + w2]);
  });
  return out;
}
/** Curva suave (Catmull-Rom → Bézier) passando por todos os pontos; um caminho SVG por fase (3 pedaços cada). */
function segmentPaths(stages: number): string[] {
  const p = trailPoints(stages);
  const at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  const piece = (i: number) => {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    return `C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  };
  return Array.from({ length: stages }, (_, s) => `M ${p[s * 3][0]} ${p[s * 3][1]} ${piece(s * 3)} ${piece(s * 3 + 1)} ${piece(s * 3 + 2)}`);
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
 * A escalada: uma trilha sinuosa sobe passando pelos checkpoints. Trechos vencidos ficam na cor de quem chegou primeiro;
 * o seu rastro acende até onde você está. As bandeiras deslizam até a posição (suavizadas quadro a quadro, sem React).
 */
export function KanaClimbTrack({ stages, owners, current, climbers }: Props) {
  const paths = useMemo(() => segmentPaths(stages), [stages]);
  const nodes = NODES.slice(0, stages + 1);
  const segRefs = useRef<(SVGPathElement | null)[]>([]);
  const trailRef = useRef<SVGPathElement | null>(null);
  const flagRefs = useRef(new Map<string, HTMLSpanElement>());
  const shown = useRef(new Map<string, number>());
  const targets = useRef(climbers);
  const stageInfo = useRef({ current, owners });
  useEffect(() => { targets.current = climbers; stageInfo.current = { current, owners }; });

  useEffect(() => {
    let raf = 0, last = performance.now();
    const pointAt = (position: number): Pt => {
      const clamped = Math.max(0, Math.min(stages, position));
      const seg = Math.min(stages - 1, Math.floor(clamped)), f = clamped - seg;
      const path = segRefs.current[seg];
      if (!path) return NODES[0];
      const point = path.getPointAtLength(path.getTotalLength() * f);
      return [point.x, point.y];
    };
    /**
     * Rastro: o trecho da fase atual, do checkpoint anterior até a bandeira, desenhado por pontos amostrados na própria
     * curva. (Tracejado não serve: com `non-scaling-stroke` o tracejado é medido em pixels de tela, não no desenho, e
     * acendia além da bandeira.) Ao terminar a fase o trecho fica aceso até o checkpoint; decidida a fase, ganha a cor de quem venceu.
     */
    let lastTrail = -1, lastD = '';
    const trailUpTo = (position: number): string => {
      // só o trecho da fase em andamento (e nunca um trecho já decidido, que tem a cor de quem venceu)
      const { current: stageNumber, owners: decided } = stageInfo.current;
      const seg = Math.max(0, Math.min(stages - 1, stageNumber - 1));
      const f = Math.max(0, Math.min(1, position - seg));
      const key = seg * 10 + f;
      if (Math.abs(key - lastTrail) < 0.0005) return lastD;
      lastTrail = key;
      const path = segRefs.current[seg];
      if (!path || f <= 0.001 || decided[seg]) return (lastD = '');
      const len = path.getTotalLength() * f, steps = Math.max(4, Math.ceil(f * 28));
      const pts = Array.from({ length: steps + 1 }, (_, i) => path.getPointAtLength(len * i / steps));
      return (lastD = `M ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')}`);
    };
    const frame = (now: number) => {
      const dt = Math.min(64, now - last); last = now;
      const k = 1 - Math.exp(-dt / 160);   // aproxima ~95% em meio segundo: anda com fluidez mesmo com atualizações espaçadas
      const placed: number[] = [];
      for (const climber of targets.current) {
        const before = shown.current.get(climber.id) ?? climber.position;
        const pos = Math.abs(climber.position - before) < 0.0005 ? climber.position : before + (climber.position - before) * k;
        shown.current.set(climber.id, pos);
        const el = flagRefs.current.get(climber.id);
        if (!el) continue;
        const [x, y] = pointAt(pos);
        // duas bandeiras no mesmo lugar: a segunda se afasta um pouco e o nome sobe
        const close = placed.some((px) => Math.abs(px - x) < 26);
        placed.push(x);
        el.style.left = `${(x / W) * 100}%`; el.style.top = `${(y / H) * 100}%`;
        el.style.setProperty('--shift', close ? '14px' : '0px'); el.style.setProperty('--lift', close ? '-18px' : '0px');
        if (climber.trail && trailRef.current) trailRef.current.setAttribute('d', trailUpTo(pos));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [stages]);

  const trailColor = climbers.find((c) => c.trail)?.color;
  return <div className="kc-track" aria-hidden="true">
    <svg className="kc-track-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {paths.map((d, i) => {
        const owner = owners[i], color = owner && owner !== 'tie' ? owner : undefined;
        return <path key={i} ref={(el) => { segRefs.current[i] = el; }} d={d} vectorEffect="non-scaling-stroke"
          className={`kc-segment ${color ? 'is-won' : owner === 'tie' ? 'is-tie' : i + 1 === current ? 'is-current' : ''}`} style={color ? { stroke: color, color } : undefined} />;
      })}
      {trailColor && <path ref={trailRef} className="kc-trail" vectorEffect="non-scaling-stroke" style={{ stroke: trailColor, color: trailColor }} />}
    </svg>
    {nodes.map(([x, y], i) => {
      const owner = i === 0 ? null : owners[i - 1];
      const style = { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, ...(owner && owner !== 'tie' ? { '--owner': owner } : {}) } as CSSProperties;
      return <span key={i} className={`kc-node ${i === 0 ? 'is-base' : ''} ${i === nodes.length - 1 ? 'is-summit' : ''} ${owner && owner !== 'tie' ? 'is-won' : ''} ${owner === 'tie' ? 'is-tie' : ''} ${i === current && !owner ? 'is-next' : ''}`} style={style}>
        {i === nodes.length - 1 ? <b lang="ja">頂</b> : i > 0 ? <small>{i}</small> : null}
      </span>;
    })}
    {climbers.map((climber) => <span key={climber.id} ref={(el) => { if (el) flagRefs.current.set(climber.id, el); else flagRefs.current.delete(climber.id); }}
      className={`kc-flag ${climber.ghost ? 'is-ghost' : ''}`} style={{ '--flag': climber.color } as CSSProperties}>
      <svg viewBox="0 0 24 32" width="22" height="30"><path d="M4 2v28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><path d="M5 3h15l-4 5 4 5H5z" fill="var(--flag)" /></svg>
      <i>{climber.name}</i>
    </span>)}
  </div>;
}
