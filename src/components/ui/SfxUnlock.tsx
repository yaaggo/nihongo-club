'use client';

import { useEffect } from 'react';
import { unlockSfx } from '@/lib/audio/sfx';

/** Prepara o contexto no primeiro gesto e ao retornar de uma suspensão do navegador. */
export function SfxUnlock() {
  useEffect(() => {
    window.addEventListener('pointerdown', unlockSfx, true);
    window.addEventListener('keydown', unlockSfx, true);
    return () => { window.removeEventListener('pointerdown', unlockSfx, true); window.removeEventListener('keydown', unlockSfx, true); };
  }, []);
  return null;
}
