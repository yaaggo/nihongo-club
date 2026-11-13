'use client';

import type { ReactNode } from 'react';

/**
 * Pergunta e resposta no MESMO lugar (janelinha): as duas faces ficam empilhadas na mesma célula da grade, centralizadas,
 * então nada pula. Ao revelar, a pergunta sobe e se desfaz enquanto a resposta chega de baixo e entra em foco (~0,25 s);
 * revelar de novo faz o caminho inverso. Com `prefers-reduced-motion`, vira um esmaecimento simples (CSS).
 */
export function FlashMorph({ front, back, revealed, className = '', onClick, label }: {
  front: ReactNode; back: ReactNode; revealed: boolean; className?: string; onClick?: () => void; label?: string;
}) {
  const Tag = onClick ? 'button' : 'div';
  return <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-label={label} title={label} tabIndex={onClick ? -1 : undefined}
    // Tocar na palavra fala em japonês sem tirar o foco do campo de resposta.
    onMouseDown={onClick ? (event) => event.preventDefault() : undefined}
    className={`fc-prompt fc-morph ${className}`} data-revealed={revealed}>
    <span className="fc-face is-front" aria-hidden={revealed}>{front}</span>
    <span className="fc-face is-back" aria-hidden={!revealed}>{back}</span>
  </Tag>;
}
