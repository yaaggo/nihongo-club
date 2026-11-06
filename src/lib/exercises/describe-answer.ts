import { readConnections } from './connections';
import type { GeneratedQuestion } from './generator';

/** Resposta legível para o admin: o texto certo ou, nos tabuleiros, os pares corretos (japonês ↔ outro lado). */
export function describeAnswer(question: GeneratedQuestion): string {
  if (question.wordSearch) return question.wordSearch.words.map(word => `${word.kana} (${word.romaji})`).join('   ·   ');
  const board = question.connections;
  if (question.format === 'connections' && board) {
    const pairs = readConnections(question.correctAnswer) ?? [];
    return pairs.map(([a, b]) => {
      const first = board.tiles.find(tile => tile.id === a), second = board.tiles.find(tile => tile.id === b);
      if (!first || !second) return '?';
      // Hiragana/palavra em japonês sempre antes; no fio português → japonês, o português vem primeiro (como na tela).
      const [left, right] = first.script === 'kana' || second.script !== 'kana' ? [first, second] : [second, first];
      return `${left.text} ↔ ${right.text}`;
    }).join('   ·   ');
  }
  return question.format === 'typed' && question.accepted.length > 1 ? question.accepted.join('  /  ') : question.correctAnswer;
}
