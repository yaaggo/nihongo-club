'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const MORPH_MS = 640;

/**
 * Pergunta e resposta no MESMO lugar: ao revelar, uma palavra se derrete na outra (desfoque + limiar de transparência,
 * o efeito "gooey"), e revelar de novo volta. As duas faces ficam empilhadas na mesma célula da grade, centralizadas,
 * então nada pula. O filtro de limiar só fica ligado durante a transição (ele serrilha o texto parado).
 * Com `prefers-reduced-motion`, vira um esmaecimento simples (CSS).
 */
export function FlashMorph({ front, back, revealed, className = '', onClick, label }: {
  front: ReactNode; back: ReactNode; revealed: boolean; className?: string; onClick?: () => void; label?: string;
}) {
  const [morphing, setMorphing] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setMorphing(true);
    const timer = setTimeout(() => setMorphing(false), MORPH_MS);
    return () => clearTimeout(timer);
  }, [revealed]);
  const Tag = onClick ? 'button' : 'div';
  return <>
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="fc-morph-defs">
      <filter id="fc-goo" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140" />
      </filter>
    </svg>
    {/* Tocar na palavra fala em japonês; não tira o foco do campo de resposta (o ↑ faz o mesmo pelo teclado). */}
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-label={label} title={label} tabIndex={onClick ? -1 : undefined} onMouseDown={onClick ? (event) => event.preventDefault() : undefined}
      className={`fc-prompt fc-morph ${className}`} data-revealed={revealed} data-morphing={morphing}>
      <span className="fc-face is-front" aria-hidden={revealed}>{front}</span>
      <span className="fc-face is-back" aria-hidden={!revealed}>{back}</span>
    </Tag>
  </>;
}
