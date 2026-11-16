'use client';

import { useEffect } from 'react';
import { preloadJapaneseText } from './speech';

/**
 * Pré-carrega os sons de uma tela (o cartão atual, os exemplos e o próximo cartão) para o toque tocar na hora.
 * Repete só quando a lista muda. Ver `preloadJapaneseText`.
 */
export function usePreloadJapanese(texts: readonly (string | null | undefined)[]): void {
  const key = texts.filter((text): text is string => !!text && !!text.trim()).join('\u0000');
  useEffect(() => {
    if (key) for (const text of key.split('\u0000')) preloadJapaneseText(text);
  }, [key]);
}
