import Link from 'next/link';
import { Check, Lock } from 'lucide-react';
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
  summit: 'M2 20l7-12 4 6 3-4 6 10z',
};

// Coordenadas no viewBox 1000x440: a trilha sobe da esquerda até o cume do Fuji (direita, alto).
const W = 1000;
const H = 440;
const XS = [70, 242, 414, 586, 758, 930];
const YS = [300, 215, 290, 205, 280, 90];

function nodeStyle(state: StepState) {
  if (state === 'current') {
    return {
      bg: 'linear-gradient(145deg,#e0484d,#8f272b)',
      bd: '#ff8a8e',
      sh: '0 0 40px rgba(229,72,77,.55), inset 0 1px 0 rgba(255,255,255,.3)',
      ic: '#fff',
    };
  }
  if (state === 'completed') {
    return {
      bg: 'linear-gradient(145deg,rgba(90,32,36,.95),rgba(30,18,20,.95))',
      bd: '#b8383b',
      sh: '0 0 22px rgba(229,72,77,.3), inset 0 1px 0 rgba(255,255,255,.15)',
      ic: '#ff8a8e',
    };
  }
  return {
    bg: 'linear-gradient(145deg,rgba(30,28,31,.9),rgba(16,15,17,.9))',
    bd: '#4a4447',
    sh: 'inset 0 -6px 12px rgba(0,0,0,.4)',
    ic: '#8e898a',
  };
}

function segment(i: number) {
  const mx = (XS[i] + XS[i + 1]) / 2;
  return `M${XS[i]} ${YS[i]} C${mx} ${YS[i]} ${mx} ${YS[i + 1]} ${XS[i + 1]} ${YS[i + 1]}`;
}

function NodeBody({ node, index }: { node: JourneyNode; index: number }) {
  const isSummit = node.key === 'summit';
  const st = nodeStyle(node.state);
  const size = isSummit ? 104 : 88;
  const interactive = node.state !== 'locked';

  const circle = (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full flex items-center justify-center transition-transform duration-200 hover:scale-[1.07]"
        style={{ background: st.bg, border: `2px solid ${st.bd}`, boxShadow: st.sh, cursor: interactive ? 'pointer' : 'not-allowed' }}
      >
        {node.state === 'completed' ? (
          <Check className="w-9 h-9" style={{ color: st.ic }} strokeWidth={2.4} />
        ) : (
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={st.ic} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={ICONS[node.key]} />
          </svg>
        )}
      </div>
      {node.state === 'current' && <div className="absolute inset-0 rounded-full border-2 border-[#e5484d] node-halo" />}
      <div
        className="absolute -right-1.5 -top-1.5 w-7 h-7 rounded-full bg-[#0d0c0e] flex items-center justify-center text-[13px] font-semibold"
        style={{ border: `1px solid ${st.bd}`, color: st.ic }}
      >
        {node.number}
      </div>
    </div>
  );

  const above = index % 2 === 1 && !isSummit;
  const locked = node.state === 'locked';
  const card = (
    <div
      className="w-[190px] rounded-[14px] px-[18px] py-4 backdrop-blur-[10px] shadow-[0_12px_34px_rgba(0,0,0,.4),inset_0_1px_0_rgba(255,255,255,.05)]"
      style={{
        background: node.state === 'current' ? 'linear-gradient(180deg,rgba(60,22,26,.7),rgba(22,20,22,.85))' : 'linear-gradient(180deg,rgba(16,15,17,.72),rgba(20,19,21,.62))',
        border: `1px solid ${node.state === 'current' ? 'rgba(229,72,77,.4)' : 'rgba(255,255,255,.06)'}`,
      }}
    >
      <div className="text-[17px] font-semibold" style={{ color: locked ? '#cfcbca' : '#fff' }}>{node.title}</div>
      <div className="mt-1.5 text-[13.5px] leading-[19px]" style={{ color: locked ? '#8e898a' : '#d0cbc9' }}>{node.description}</div>
    </div>
  );

  const content = (
    <div className="flex flex-col items-center gap-3.5" style={{ flexDirection: above ? 'column-reverse' : 'column' }}>
      {circle}
      {card}
    </div>
  );

  // O centro do círculo fica exatamente sobre o ponto (XS, YS) da trilha.
  const offset = above ? `calc(-100% + ${size / 2}px)` : `-${size / 2}px`;
  return (
    <div
      className="absolute animate-up"
      style={{ left: `${(XS[index] / W) * 100}%`, top: `${(YS[index] / H) * 100}%`, transform: `translate(-50%, ${offset})`, animationDelay: `${0.35 + index * 0.12}s` }}
    >
      {interactive ? <Link href={node.href} aria-label={`${node.number}. ${node.title}`}>{content}</Link> : content}
    </div>
  );
}

export function JourneyMap({ nodes }: { nodes: JourneyNode[] }) {
  return (
    <>
      {/* Desktop: mapa em SVG subindo ao Fuji */}
      <div className="relative hidden lg:block w-full mb-16" style={{ aspectRatio: `${W} / ${H}`, maxHeight: 460 }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none animate-fade" fill="none" strokeLinecap="round" aria-hidden>
          {nodes.slice(0, -1).map((n, i) => (
            <g key={n.key}>
              <path d={segment(i)} stroke="rgba(0,0,0,.5)" strokeWidth="12" vectorEffect="non-scaling-stroke" />
              <path d={segment(i)} stroke="#5a5256" strokeWidth="3" strokeDasharray="2 12" vectorEffect="non-scaling-stroke" className="trail-march" />
              {n.state === 'completed' && (
                <path d={segment(i)} stroke="#e5484d" strokeWidth="4" strokeDasharray="14 14" vectorEffect="non-scaling-stroke" className="trail-march" style={{ filter: 'drop-shadow(0 0 6px rgba(229,72,77,.8))' }} />
              )}
            </g>
          ))}
        </svg>
        {nodes.map((node, i) => (
          <NodeBody key={node.key} node={node} index={i} />
        ))}
      </div>

      {/* Mobile: lista vertical */}
      <ol className="lg:hidden space-y-3">
        {nodes.map((node) => {
          const st = nodeStyle(node.state);
          const row = (
            <div
              className="flex items-center gap-4 rounded-[14px] px-4 py-3 border backdrop-blur-[10px]"
              style={{
                background: node.state === 'current' ? 'linear-gradient(180deg,rgba(60,22,26,.7),rgba(22,20,22,.85))' : 'rgba(16,15,17,.72)',
                borderColor: node.state === 'current' ? 'rgba(229,72,77,.4)' : 'rgba(255,255,255,.06)',
              }}
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold border shrink-0" style={{ borderColor: st.bd, color: st.ic }}>
                {node.state === 'completed' ? <Check className="w-5 h-5" /> : node.state === 'locked' ? <Lock className="w-4 h-4" /> : node.number}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-white">{node.title}</div>
                <div className="text-[13px] text-[#b5b0ae]">{node.description}</div>
              </div>
            </div>
          );
          return <li key={node.key}>{node.state === 'locked' ? row : <Link href={node.href}>{row}</Link>}</li>;
        })}
      </ol>
    </>
  );
}
