import type { MouseEvent, PointerEvent } from 'react';

// Último botão que já tocou no `pointerdown`: o `click` que vem logo depois dele não toca de novo.
let last: { target: EventTarget; at: number } | null = null;
const SAME_PRESS_MS = 1000;

/**
 * Props para um botão de "ouvir" tocar o som assim que o dedo/mouse encosta (`pointerdown`), sem esperar soltar
 * (`click`), o que tira de 50 a 100 ms no celular. Teclado (Enter/Espaço) continua tocando pelo `click`.
 * Use só onde o botão apenas toca som: se o clique também faz outra coisa, mantenha o `onClick` normal.
 */
export function pressToPlay(play: () => void) {
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      last = { target: event.currentTarget, at: Date.now() };
      play();
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      const samePress = last && last.target === event.currentTarget && Date.now() - last.at < SAME_PRESS_MS;
      last = null;
      if (samePress) return;
      play();
    },
  };
}
