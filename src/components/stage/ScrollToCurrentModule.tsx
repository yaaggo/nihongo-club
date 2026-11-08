'use client';

import { useEffect, useRef } from 'react';

/** Ao abrir a página, rola a lista de módulos para deixar o módulo atual perto do topo,
 *  com um pedaço do anterior à vista para indicar que ainda dá para rolar para cima. */
export function ScrollToCurrentModule({ targetId, peek = 28 }: { targetId?: string; peek?: number }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const container = marker.current?.parentElement;
    if (!container || !targetId) return;
    // Celular em pé: a lista não rola sozinha, então nada a fazer.
    if (container.scrollHeight <= container.clientHeight + 1) return;
    const target = container.querySelector<HTMLElement>(`[data-module-id="${targetId}"], #${CSS.escape(targetId)}`);
    if (!target) return;
    const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top: Math.max(0, offset - peek), behavior: 'auto' });
  }, [targetId, peek]);
  return <span ref={marker} hidden aria-hidden="true" />;
}
