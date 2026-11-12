'use client';

import { useEffect, useRef } from 'react';
import { isTypingTarget } from './useRestartShortcut';

/** Alternativa escolhida por uma tecla numérica: 1–9 são as nove primeiras e 0 é a décima. Outras teclas não escolhem nada. */
export function choiceIndexForKey(key: string): number | null {
  if (!/^[0-9]$/.test(key)) return null;
  return key === '0' ? 9 : Number(key) - 1;
}

/**
 * Atalho das alternativas: as teclas 1–9 (e 0 para a décima) escolhem a alternativa daquela posição, sem precisar do mouse.
 * Não age com Ctrl/Cmd/Alt, tecla segurada, composição de texto (IME), foco em campo de digitação nem com um diálogo aberto
 * por cima da pergunta (sair do duelo, subida de elo).
 */
export function useChoiceShortcut(options: string[], onChoose: (option: string) => void, enabled = true) {
  const latest = useRef({ options, onChoose });
  useEffect(() => { latest.current = { options, onChoose }; });
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTypingTarget(event.target)) return;
      const index = choiceIndexForKey(event.key);
      const option = index === null ? undefined : latest.current.options[index];
      if (option === undefined) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      latest.current.onChoose(option);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
