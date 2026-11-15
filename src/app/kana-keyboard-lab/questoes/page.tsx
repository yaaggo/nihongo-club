import type { Metadata } from 'next';
import { KanaKeyboardQuestionsLab } from '@/components/kana-keyboard/KanaKeyboardQuestionsLab';

// Rota de teste: mostra o teclado dentro da tela de pergunta real. Sem link em nenhuma tela do app.
export const metadata: Metadata = { title: 'Teclado de kana nas questões (teste)', robots: { index: false, follow: false } };

export default function KanaKeyboardQuestionsLabPage() {
  return <KanaKeyboardQuestionsLab />;
}
