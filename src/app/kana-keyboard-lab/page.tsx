import type { Metadata } from 'next';
import { KanaKeyboardLab } from '@/components/kana-keyboard/KanaKeyboardLab';

// Rota de teste do componente isolado: não há link para ela em nenhuma tela do app.
export const metadata: Metadata = { title: 'Teclado de kana (teste)', robots: { index: false, follow: false } };

export default function KanaKeyboardLabPage() {
  return <KanaKeyboardLab />;
}
