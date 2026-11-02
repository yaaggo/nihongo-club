import Link from 'next/link';
import { Check, Lock, Timer } from 'lucide-react';
import { JourneyStep, StepKey, StepState } from '@/lib/journey/steps';

export interface JourneyNode extends JourneyStep {
  state: StepState;
  href: string;
}

const ICONS: Record<StepKey, string> = {
  learn: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  questions: 'M4 5h16v11H9l-5 4zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4M12 14.8v.2',
  writing: 'M16 3l5 5L8 21H3v-5zM13 6l5 5',
  romaji: 'M7 7h11l-3-3M17 17H6l3 3M4 12h16',
  words: 'M5 21V4M5 4h13l-2 4 2 4H5',
  summit: 'M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z',
};

// Coordenadas do design (canvas 1672x941): o caminho sobe de baixo-esquerda até o topo do Fuji.
const CANVAS_W = 1672;
const CANVAS_H = 941;
const POINTS: Array<[number, number]> = [
  [470, 770],
  [680, 690],
  [890, 610],
  [1080, 540],
  [1250, 470],
  [1500, 330],
];
const SEGMENTS = [
  'M470 770 C560 770 590 690 680 690',
  'M680 690 C770 690 800 610 890 610',
  'M890 610 C980 610 990 540 1080 540',
  'M1080 540 C1170 540 1160 470 1250 470',
  'M1250 470 C1340 470 1400 330 1500 330',
];

const R = 34; // raio dos nós (menor que o design original, que usava 44)
const R_SUMMIT = 42;

function nodeStyle(state: StepState, summit: boolean) {
  if (state === 'current') {
    return { fill: 'url(#nodeCurrent)', stroke: '#ff8a8e', icon: '#fff', glow: 'drop-shadow(0 0 14px rgba(229,72,77,.65))' };
  }
  if (state === 'completed') {
    return { fill: 'url(#nodeDone)', stroke: '#c9444a', icon: '#ff8a8e', glow: 'drop-shadow(0 0 9px rgba(229,72,77,.35))' };
  }
  return {
    fill: 'url(#nodeLocked)',
    stroke: summit ? '#a8393d' : '#4a4447',
    icon: summit ? '#e5484d' : '#8e898a',
    glow: 'none',
  };
}

function MapNode({ node, index }: { node: JourneyNode; index: number }) {
  const [cx, cy] = POINTS[index];
  const summit = node.key === 'summit';
  const r = summit ? R_SUMMIT : R;
  const st = nodeStyle(node.state, summit);
  const interactive = node.state !== 'locked';
  const delay = `${0.35 + index * 0.12}s`;

  const body = (
    <g className="animate-up" style={{ animationDelay: delay, cursor: interactive ? 'pointer' : 'not-allowed' }}>
      {node.state === 'current' && (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5484d" strokeWidth="2" className="node-halo" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      )}
      <g className="journey-node" style={{ transformBox: 'fill-box', transformOrigin: 'center', filter: st.glow }}>
        <circle cx={cx} cy={cy} r={r} fill={st.fill} stroke={st.stroke} strokeWidth="2" />
        {node.state === 'completed' ? (
          <path d="M-9 0l6 6 12-12" transform={`translate(${cx} ${cy})`} fill="none" stroke={st.icon} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path
            d={ICONS[node.key]}
            transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`}
            fill="none"
            stroke={st.icon}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
      <circle cx={cx + r * 0.72} cy={cy - r * 0.72} r="11" fill="#0d0c0e" stroke={st.stroke} strokeWidth="1" />
      <text x={cx + r * 0.72} y={cy - r * 0.72 + 4.5} textAnchor="middle" fontSize="12" fontWeight="600" fill={st.icon}>
        {node.number}
      </text>
      <text
        x={index === 0 ? cx - r : cx}
        y={cy + r + 26}
        textAnchor={index === 0 ? 'start' : 'middle'}
        fontSize="16"
        fontWeight="600"
        fill={node.state === 'locked' ? '#b9b3b3' : '#fff'}
        style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.75)', strokeWidth: 4, strokeLinejoin: 'round' }}
      >
        {node.title}
      </text>
    </g>
  );

  return interactive ? (
    <Link href={node.href} aria-label={`${node.number}. ${node.title}`}>
      {body}
    </Link>
  ) : (
    <g aria-label={`${node.number}. ${node.title} (bloqueado)`}>{body}</g>
  );
}

export interface BonusNode {
  href: string;
  unlocked: boolean;
}

// Nó extra, ao lado do cume: aparece desde o começo e abre quando o Desafio final é concluído.
const BONUS_POINT: [number, number] = [1318, 205];

function BonusMapNode({ bonus }: { bonus: BonusNode }) {
  const [cx, cy] = BONUS_POINT;
  const r = 30;
  const stroke = bonus.unlocked ? '#ff8a8e' : '#4a4447';
  const body = (
    <g className="animate-up" style={{ animationDelay: '1.2s', cursor: bonus.unlocked ? 'pointer' : 'not-allowed' }}>
      {bonus.unlocked && (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5484d" strokeWidth="2" className="node-halo" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      )}
      <g className="journey-node" style={{ transformBox: 'fill-box', transformOrigin: 'center', filter: bonus.unlocked ? 'drop-shadow(0 0 14px rgba(229,72,77,.65))' : 'none' }}>
        <circle cx={cx} cy={cy} r={r} fill={bonus.unlocked ? 'url(#nodeCurrent)' : 'url(#nodeLocked)'} stroke={stroke} strokeWidth="2" />
        <path
          d="M12 7v5l3 2M9 2h6M12 2v3M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z"
          transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`}
          fill="none"
          stroke={bonus.unlocked ? '#fff' : '#8e898a'}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <text
        x={cx}
        y={cy + r + 24}
        textAnchor="middle"
        fontSize="16"
        fontWeight="600"
        fill={bonus.unlocked ? '#fff' : '#b9b3b3'}
        style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,.75)', strokeWidth: 4, strokeLinejoin: 'round' }}
      >
        Modo Tempo
      </text>
    </g>
  );

  return bonus.unlocked ? (
    <Link href={bonus.href} aria-label="Modo Tempo">
      {body}
    </Link>
  ) : (
    <g role="img" aria-label="Modo Tempo (bloqueado)">{body}</g>
  );
}

export function JourneyMap({ nodes, bonus }: { nodes: JourneyNode[]; bonus?: BonusNode }) {
  return (
    <>
      {/* Desktop: caminho sobre a imagem de fundo, alinhado ao enquadramento "cover" */}
      <svg
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        preserveAspectRatio="xMidYMid slice"
        className="journey-map-svg fixed inset-0 w-full h-full z-[8] pointer-events-none"
        fill="none"
        strokeLinecap="round"
        role="group"
        aria-label="Caminho até o topo do Monte Fuji"
      >
        <defs>
          <linearGradient id="nodeCurrent" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e0484d" />
            <stop offset="1" stopColor="#8f272b" />
          </linearGradient>
          <linearGradient id="nodeDone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5a2024" />
            <stop offset="1" stopColor="#1e1214" />
          </linearGradient>
          <linearGradient id="nodeLocked" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1e1c1f" />
            <stop offset="1" stopColor="#100f11" />
          </linearGradient>
        </defs>

        <g className="animate-fade">
          {SEGMENTS.map((d, i) => (
            <g key={d}>
              <path d={d} stroke="rgba(0,0,0,.6)" strokeWidth="14" />
              <path d={d} stroke="#8a7f84" strokeWidth="3.5" strokeDasharray="2 12" className="trail-march" />
              {(nodes[i].state === 'completed' || nodes[i + 1]?.state === 'completed') && (
                <path d={d} stroke="#e5484d" strokeWidth="5" strokeDasharray="14 14" className="trail-march" style={{ filter: 'drop-shadow(0 0 7px rgba(229,72,77,.85))' }} />
              )}
            </g>
          ))}
        </g>

        <g className="pointer-events-auto">
          {nodes.map((node, i) => (
            <MapNode key={node.key} node={node} index={i} />
          ))}
          {bonus && <BonusMapNode bonus={bonus} />}
        </g>
      </svg>

      {/* Mobile: lista vertical */}
      <ol className="journey-list space-y-3">
        {nodes.map((node) => {
          const row = (
            <div
              className="flex items-center gap-4 rounded-[14px] px-4 py-3 border backdrop-blur-[10px]"
              style={{
                background: node.state === 'current' ? 'linear-gradient(180deg,rgba(60,22,26,.7),rgba(22,20,22,.85))' : 'rgba(16,15,17,.72)',
                borderColor: node.state === 'current' ? 'rgba(229,72,77,.4)' : 'rgba(255,255,255,.06)',
              }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold border shrink-0"
                style={{ borderColor: nodeStyle(node.state, false).stroke, color: nodeStyle(node.state, false).icon }}
              >
                {node.state === 'completed' ? <Check className="w-5 h-5" /> : node.state === 'locked' ? <Lock className="w-4 h-4" /> : node.number}
              </div>
              <div className="font-semibold text-white">{node.title}</div>
            </div>
          );
          return <li key={node.key}>{node.state === 'locked' ? row : <Link href={node.href}>{row}</Link>}</li>;
        })}
        {bonus && (
          <li>
            {(() => {
              const row = (
                <div className="flex items-center gap-4 rounded-[14px] px-4 py-3 border backdrop-blur-[10px]" style={{ background: bonus.unlocked ? 'linear-gradient(180deg,rgba(60,22,26,.7),rgba(22,20,22,.85))' : 'rgba(16,15,17,.72)', borderColor: bonus.unlocked ? 'rgba(229,72,77,.4)' : 'rgba(255,255,255,.06)' }}>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center border shrink-0" style={{ borderColor: bonus.unlocked ? '#ff8a8e' : '#4a4447', color: bonus.unlocked ? '#ff8a8e' : '#8e898a' }}>
                    {bonus.unlocked ? <Timer className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="font-semibold text-white">Modo Tempo</div>
                </div>
              );
              return bonus.unlocked ? <Link href={bonus.href}>{row}</Link> : row;
            })()}
          </li>
        )}
      </ol>
    </>
  );
}
