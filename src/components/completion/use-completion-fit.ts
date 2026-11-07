'use client';

import { useLayoutEffect, type RefObject } from 'react';

/**
 * Faz a tela de resultado caber inteira abaixo da barra do site: mede o espaço, escala o conteúdo e o centraliza.
 * No celular (<= 700 px) a altura é automática e a página rola. Compartilhado por `ActivityCelebration` e pelo resultado do Modo Tempo.
 */
export function useCompletionFit(viewportRef: RefObject<HTMLDivElement | null>, contentRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    let frame = 0;
    function fit() {
      if (!viewport || !content) return;
      const parentTopPadding = parseFloat(getComputedStyle(viewport.parentElement ?? viewport).paddingTop) || 0;
      viewport.style.marginTop = `${-Math.min(20, parentTopPadding)}px`;
      if (window.innerWidth <= 700) {
        viewport.style.height = 'auto';
        viewport.style.setProperty('--completion-scale', '1');
        return;
      }
      let bottomSpace = 8;
      for (let parent = viewport.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        bottomSpace += (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.marginBottom) || 0);
      }
      const height = Math.max(1, window.innerHeight - viewport.getBoundingClientRect().top - bottomSpace);
      viewport.style.height = `${height}px`;
      const scale = Math.min(1, height / Math.max(1, content.offsetHeight), viewport.clientWidth / Math.max(1, content.offsetWidth));
      viewport.style.setProperty('--completion-scale', String(scale));
      viewport.style.setProperty('--completion-center-y', `${content.offsetHeight * scale / 2}px`);
    }
    function scheduleFit() { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); }
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleFit);
    observer?.observe(content);
    observer?.observe(viewport);
    window.addEventListener('resize', scheduleFit);
    return () => { observer?.disconnect(); window.removeEventListener('resize', scheduleFit); cancelAnimationFrame(frame); };
  }, [viewportRef, contentRef]);
}
