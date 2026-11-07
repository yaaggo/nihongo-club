'use client';

import { useRef, type PointerEvent as ReactPointerEvent } from 'react';

/** Quanto o ponteiro pode andar entre apertar e soltar e ainda ser um toque (mão tremendo, toque rápido no celular). */
export const TAP_SLOP_PX = 16;

const tapId = (target: EventTarget | null) => (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tap]')?.dataset.tap ?? null;

/**
 * Toques rápidos em peças pequenas. O navegador só gera "click" se apertar e soltar caírem no MESMO elemento; a mão tremendo, uma
 * peça que encolhe ao apertar (`active:scale-*`) ou peças vizinhas muito coladas fazem o toque cair fora e se perder, e quem clica
 * depressa vê só o segundo clique valer. Aqui o toque vale ao SOLTAR, desde que o ponteiro tenha ficado a até `TAP_SLOP_PX` de onde apertou
 * (ou solte sobre a mesma peça), e o "click" que o navegador gera depois não conta de novo. Cliques sem ponteiro (teclado, leitor de
 * tela, testes) continuam funcionando pelo `click`.
 *
 * Uso: espalhe `containerProps` no elemento que envolve as peças, dê `data-tap={id}` a cada peça e `onClick={() => tap.click(id)}`.
 */
export function usePointerTap(onTap: (id: string) => void, enabled = true) {
  const origin = useRef<{ id: string; x: number; y: number } | null>(null);
  const handled = useRef<{ id: string; at: number } | null>(null);
  return {
    containerProps: {
      onPointerDown(event: ReactPointerEvent<HTMLElement>) {
        const id = tapId(event.target);
        if (!enabled || id === null || (event.pointerType === 'mouse' && event.button !== 0)) { origin.current = null; return; }
        origin.current = { id, x: event.clientX, y: event.clientY };
      },
      onPointerUp(event: ReactPointerEvent<HTMLElement>) {
        const start = origin.current;
        origin.current = null;
        if (!start || !enabled) return;
        const sameTile = tapId(event.target) === start.id;
        if (!sameTile && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) return;   // foi um arrasto de verdade
        handled.current = { id: start.id, at: Date.now() };
        onTap(start.id);
      },
      onPointerCancel() { origin.current = null; },
    },
    /** `onClick` de cada peça: ignora o clique que acompanha um toque já tratado. */
    click(id: string) {
      const done = handled.current;
      handled.current = null;
      if (done && done.id === id && Date.now() - done.at < 600) return;
      onTap(id);
    },
  };
}
