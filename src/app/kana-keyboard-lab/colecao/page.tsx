import type { Metadata } from 'next';
import { KanaKeyboardCollection } from '@/components/kana-keyboard/KanaKeyboardCollection';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion, type QuestionKind } from '@/lib/exercises/generator';
import { MODULES } from '@/lib/content/data';

// Rota de teste: sessão com questões reais (as 4 montagens que usam o teclado) com o conteúdo até a Linha T.
// Sem link em nenhuma tela do app. Cada abertura sorteia questões novas.
export const metadata: Metadata = { title: 'Coleção de exercícios com o teclado (teste)', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const MODULE_ID = 'hiragana-linha-t';
const KINDS: QuestionKind[] = ['romaji-tiles-chars', 'romaji-tiles-word', 'meaning-tiles-word', 'audio-tiles-word'];
const PER_KIND = 3;

export default function KanaKeyboardCollectionPage() {
  const chars = getCumulativeCharacters(MODULE_ID);
  const words = getCumulativeWords(MODULE_ID);
  const byKind = KINDS.map(kind =>
    generateExerciseQuestions('mixed', PER_KIND, chars, words, { currentModuleId: MODULE_ID, modules: MODULES, onlyKind: kind }).map(toClientQuestion),
  );
  // Intercala os tipos (1º de cada tipo, 2º de cada tipo...) para a sessão variar.
  const questions = Array.from({ length: PER_KIND }, (_, round) => byKind.map(list => list[round]).filter(Boolean)).flat();
  return <KanaKeyboardCollection questions={questions} />;
}
