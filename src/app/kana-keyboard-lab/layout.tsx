import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Laboratório do teclado de kana: páginas de teste que existem só em desenvolvimento.
 * Em produção toda rota debaixo de /kana-keyboard-lab responde 404.
 */
export function kanaKeyboardLabEnabled(env: string | undefined = process.env.NODE_ENV) {
  return env !== 'production';
}

export default function KanaKeyboardLabLayout({ children }: { children: ReactNode }) {
  if (!kanaKeyboardLabEnabled()) notFound();
  return children;
}
