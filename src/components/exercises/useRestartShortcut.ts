'use client';

import { useEffect } from 'react';

/** Foco em um campo onde se digita (caixa de resposta, textarea, select ou área editável)? Nesses casos "R" é só uma letra. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Atalho "R": recomeça a atividade do zero (esquece a tentativa atual), durante ou depois dela, para dar para
 * tentar várias vezes até um bom tempo. Não age com Ctrl/Cmd/Alt, tecla segurada, composição de texto (IME) nem
 * quando o foco está em um campo de digitação.
 */
export function useRestartShortcut(onRestart: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'r' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      onRestart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onRestart, enabled]);
}
