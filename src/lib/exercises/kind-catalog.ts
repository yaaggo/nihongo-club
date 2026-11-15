import { QUESTION_DIFFICULTY, type QuestionKind } from './difficulty';

export type KindCategory = 'choice' | 'typed' | 'tiles' | 'audio' | 'board';
export const KIND_CATEGORIES: Record<KindCategory, string> = {
  choice: 'Escolher a alternativa',
  typed: 'Digitar a resposta',
  tiles: 'Montar com as peças',
  audio: 'Ouvir e responder',
  board: 'Ligar pares (conexões e fios)',
};

export interface KindInfo { name: string; category: KindCategory; description: string }

/** Nome e descrição de cada tipo de questão, usados no laboratório do admin. Todo tipo novo precisa estar aqui. */
export const KIND_CATALOG: Record<QuestionKind, KindInfo> = {
  'char-choice-romaji': { name: 'Hiragana → romaji (escolha)', category: 'choice', description: 'Mostra um hiragana e pede a leitura entre várias alternativas.' },
  'romaji-choice-char': { name: 'Romaji → hiragana (escolha)', category: 'choice', description: 'Mostra a leitura em romaji e pede o hiragana correspondente.' },
  'word-choice-romaji': { name: 'Palavra → leitura (escolha)', category: 'choice', description: 'Mostra uma palavra em hiragana e pede a leitura em romaji.' },
  'word-choice-meaning': { name: 'Palavra → significado (escolha)', category: 'choice', description: 'Mostra uma palavra em japonês e pede o significado em português.' },
  'char-type-romaji': { name: 'Hiragana → romaji (digitar)', category: 'typed', description: 'Mostra um hiragana e pede o romaji digitado, sem alternativas.' },
  'word-type-romaji': { name: 'Palavra → romaji (digitar)', category: 'typed', description: 'Mostra uma palavra e pede a leitura em romaji digitada.' },
  'word-type-meaning': { name: 'Palavra → significado (digitar)', category: 'typed', description: 'Mostra uma palavra e pede o significado digitado em português.' },
  'sequence-type-romaji': { name: 'Sequência de hiraganas → romaji', category: 'typed', description: 'Mostra três hiraganas seguidos e pede a leitura completa.' },
  'romaji-tiles-chars': { name: 'Romaji → hiraganas (montar)', category: 'tiles', description: 'Mostra uma leitura e pede para montar os hiraganas na ordem certa.' },
  'meaning-tiles-word': { name: 'Significado → palavra (montar)', category: 'tiles', description: 'Mostra o significado em português e pede para montar a palavra em hiragana.' },
  'romaji-tiles-word': { name: 'Romaji → palavra (montar)', category: 'tiles', description: 'Mostra a leitura de uma palavra e pede para montá-la em hiragana.' },
  'audio-choice-romaji': { name: 'Áudio → leitura (escolha)', category: 'audio', description: 'Toca um som e pede a leitura em romaji, sem mostrar o caractere.' },
  'audio-choice-char': { name: 'Áudio → hiragana (escolha)', category: 'audio', description: 'Toca um som e pede o hiragana correspondente.' },
  'audio-choice-meaning': { name: 'Áudio → significado (escolha)', category: 'audio', description: 'Toca uma palavra e pede o significado em português.' },
  'audio-type-word': { name: 'Áudio → romaji da palavra (digitar)', category: 'audio', description: 'Toca uma palavra e pede a leitura digitada em romaji.' },
  'audio-type-sequence': { name: 'Áudio → romaji da sequência (digitar)', category: 'audio', description: 'Toca três sons seguidos e pede o romaji digitado na ordem.' },
  'audio-tiles-word': { name: 'Áudio → palavra (montar)', category: 'audio', description: 'Toca uma palavra e pede para montá-la em hiragana.' },
  'char-connections': { name: 'Conexões de hiraganas', category: 'board', description: 'Grade de 16 peças: encontre 4 pares de hiragana e romaji, com peças extras.' },
  'word-connections': { name: 'Conexões de palavras', category: 'board', description: 'Grade de 16 peças com palavras curtas e suas leituras.' },
  'char-wires': { name: 'Fios: hiragana ↔ romaji', category: 'board', description: 'Ligue 4 hiraganas aos 4 romajis correspondentes.' },
  'word-wires': { name: 'Fios: palavra ↔ romaji', category: 'board', description: 'Ligue 4 palavras às suas 4 leituras em romaji.' },
  'word-meaning-wires': { name: 'Fios: palavra → significado', category: 'board', description: 'Ligue 4 palavras em japonês aos seus significados em português.' },
  'word-search': { name: 'Caça-palavras 5x5', category: 'board', description: 'Ache 4 palavras escondidas numa grade 5x5, em qualquer direção (horizontal, vertical, diagonal, de frente para trás ou ao contrário).' },
  'meaning-word-wires': { name: 'Fios: significado → palavra', category: 'board', description: 'Ligue 4 significados em português às palavras em japonês.' },
  'romaji-choice-spelling': { name: 'Romaji → grafia certa (regras)', category: 'choice', description: 'Mostra a leitura e pede a grafia certa entre opções quase iguais (vogal longa, っ, partícula).' },
  'phrase-choice-reading': { name: 'Trecho → leitura (partículas)', category: 'choice', description: 'Mostra um trecho com は ou へ e pede a leitura certa (wa/ha, e/he).' },
  'word-choice-beats': { name: 'Contar batidas', category: 'choice', description: 'Mostra uma palavra e pede quantas batidas ela tem, contando vogais longas e っ.' },
  'gap-choice-kana': { name: 'Completar o kana que falta', category: 'choice', description: 'Mostra uma palavra ou frase com uma lacuna e pede o kana certo (vogal longa ou partícula).' },
  'audio-choice-spelling': { name: 'Áudio → grafia certa', category: 'audio', description: 'Toca uma palavra ou frase e pede a grafia certa entre duas quase iguais.' },
  'meaning-tiles-sentence': { name: 'Significado → frase (montar)', category: 'tiles', description: 'Mostra a tradução e pede para montar a frase com palavras e partículas.' },
};

/** Tipos agrupados por categoria e ordenados por dificuldade, para montar o seletor. */
export function groupedKinds(): { category: KindCategory; label: string; kinds: QuestionKind[] }[] {
  const kinds = Object.keys(KIND_CATALOG) as QuestionKind[];
  return (Object.keys(KIND_CATEGORIES) as KindCategory[]).map(category => ({
    category, label: KIND_CATEGORIES[category],
    kinds: kinds.filter(kind => KIND_CATALOG[kind].category === category).sort((a, b) => QUESTION_DIFFICULTY[a] - QUESTION_DIFFICULTY[b]),
  })).filter(group => group.kinds.length);
}
