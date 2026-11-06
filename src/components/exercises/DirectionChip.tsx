import { ArrowLeftRight, Languages, Volume2 } from 'lucide-react';
import type { QuestionKind } from '@/lib/exercises/difficulty';
import { directionFor, SIDE_LABEL, type Side } from './question-meta';

function SideTag({ side, given, labeled }: { side: Side; given: boolean; labeled: boolean }) {
  const label = SIDE_LABEL[side];
  const tone = given ? 'bg-white/[0.12] border-white/30 text-white' : 'bg-[#EF4444]/15 border-[#EF4444]/50 text-[#ff9a9d]';
  const title = given ? `Você recebe: ${label.name}` : `Você responde em: ${label.name}`;
  if (labeled) return <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[12px] sm:text-[13px] font-semibold ${tone}`} title={title}>
    <span lang={label.lang} className="font-bold">{label.symbol}</span><span className="hidden sm:inline">{label.name}</span>
  </span>;
  return <span className={`inline-flex items-center justify-center min-w-[38px] h-9 px-2.5 rounded-xl border text-[18px] leading-none font-bold ${tone}`} title={title}>
    {side === 'sound' ? <Volume2 className="w-5 h-5" strokeWidth={2.4} aria-hidden /> : <span lang={label.lang} aria-hidden>{label.symbol}</span>}
    <span className="sr-only">{label.name}</span>
  </span>;
}

/**
 * De qual lado vem a pergunta e para qual vai a resposta (⇄). No cartão da questão fica no canto superior esquerdo,
 * só com símbolos; nas conexões (`labeled`) mantém o texto, no cabeçalho.
 */
export function DirectionChip({ kind, inline = false, labeled = false }: { kind?: QuestionKind; inline?: boolean; labeled?: boolean }) {
  const direction = directionFor(kind);
  if (!direction) return null;
  const tile = labeled ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-xl';
  return <div className={`direction-chip ${inline ? (labeled ? 'ml-auto shrink-0' : 'shrink-0') : 'absolute top-3 left-3 z-20'} inline-flex items-center ${labeled ? 'gap-1.5' : 'gap-2'} select-none`} data-from={direction.from} data-to={direction.to}
    role="img" aria-label={`${SIDE_LABEL[direction.from].name} ⇄ ${SIDE_LABEL[direction.to].name}`}>
    {direction.translation && <span className={`grid place-items-center ${tile} bg-[#EF4444] text-white`} title="Tradução entre línguas"><Languages className={labeled ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={2.3} aria-hidden /></span>}
    <SideTag side={direction.from} given labeled={labeled} />
    <ArrowLeftRight className={labeled ? 'w-4 h-4 text-[#9CA3AF]' : 'w-5 h-5 text-[#9CA3AF]'} strokeWidth={2.4} aria-hidden />
    <SideTag side={direction.to} given={false} labeled={labeled} />
  </div>;
}
