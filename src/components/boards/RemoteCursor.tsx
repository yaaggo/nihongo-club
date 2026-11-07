import type { Ref } from 'react';
import { Eraser, Hand, Type } from 'lucide-react';
import type { Tool } from '@/lib/boards/types';

/** Tamanho de cada ícone (px) e a ponta "quente" (onde o cursor de verdade está) dentro dele. O pincel é maior para ser reconhecível. */
const ICON: Record<Tool, { size: number; hot: [number, number] }> = {
  select: { size: 24, hot: [3, 2] }, pen: { size: 34, hot: [4, 30] }, hand: { size: 24, hot: [12, 12] },
  eraser: { size: 24, hot: [12, 12] }, text: { size: 24, hot: [12, 12] }, rect: { size: 24, hot: [12, 12] },
};

/** Fude (pincel japonês): cabo de bambu com nós, virola e o tufo de pelos na cor da pessoa, ponta embaixo à esquerda. */
function BrushIcon({ color }: { color: string }) {
  return <svg viewBox="0 0 24 24" width={ICON.pen.size} height={ICON.pen.size} aria-hidden="true">
    <g transform="translate(3 21) rotate(45) translate(-12 -23)" strokeLinecap="round">
      <line x1="12" y1="1.6" x2="12" y2="13" stroke="#0d0e10" strokeWidth="4.4" />
      <line x1="12" y1="1.6" x2="12" y2="13" stroke="#c99a5b" strokeWidth="2.6" />
      <line x1="10.9" y1="5" x2="13.1" y2="5" stroke="#7a5631" strokeWidth="0.9" />
      <line x1="10.9" y1="9" x2="13.1" y2="9" stroke="#7a5631" strokeWidth="0.9" />
      <circle cx="12" cy="1.2" r="1.1" fill="none" stroke="#0d0e10" strokeWidth="1.6" />
      <rect x="9.9" y="12.3" width="4.2" height="2.6" rx="0.6" fill="#2a2b30" stroke="#0d0e10" strokeWidth="0.8" />
      <path d="M10 14.6 C9.4 17.6 10.8 20.6 12 23.2 C13.2 20.6 14.6 17.6 14 14.6 Z" fill={color} stroke="#0d0e10" strokeWidth="1" strokeLinejoin="round" />
    </g>
  </svg>;
}

/** Seta de seleção clássica, preenchida com a cor da pessoa. */
function ArrowIcon({ color }: { color: string }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M3 2 L3 19.5 L7.6 15.4 L10.6 22 L13.6 20.6 L10.7 14.2 L16.8 14 Z" fill={color} stroke="#0d0e10" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>;
}

function ToolIcon({ tool, color }: { tool: Tool; color: string }) {
  if (tool === 'pen') return <BrushIcon color={color} />;
  if (tool === 'select') return <ArrowIcon color={color} />;
  if (tool === 'rect') return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="board-cursor-glyph">
    <path d="M12 4v5M12 15v5M4 12h5M15 12h5" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </svg>;
  const Icon = tool === 'hand' ? Hand : tool === 'eraser' ? Eraser : Type;
  return <Icon size={24} color={color} strokeWidth={2.2} className="board-cursor-glyph" aria-hidden="true" />;
}

interface Props { name: string; color: string; tool: Tool; ref?: Ref<HTMLDivElement> }

/**
 * Cursor de outra pessoa. A posição NÃO passa pelo React: o laço de desenho do quadro escreve `transform` direto no elemento
 * (o React só re-renderiza quando a ferramenta, o nome ou a cor mudam).
 */
export function RemoteCursor({ name, color, tool, ref }: Props) {
  const { size, hot: [hx, hy] } = ICON[tool];
  // nome embaixo à direita da ponta; no pincel (que sobe para a direita) fica logo à direita da ponta
  const label = tool === 'pen' ? { left: 14, top: -4 } : { left: size - hx - 4, top: size - hy - 2 };
  return <div ref={ref} className="board-cursor" aria-hidden="true">
    <span className="board-cursor-icon" style={{ left: -hx, top: -hy, width: size, height: size }}><ToolIcon tool={tool} color={color} /></span>
    <span className="board-cursor-name" style={{ background: color, ...label }}>{name}</span>
  </div>;
}
