import { describe, expect, it } from 'vitest';
import { WORDS, CHARACTERS } from '@/lib/content/data';
import { createWordSearch, findInGrid, searchableWords, wordSearchAnswer, WORD_SEARCH_SIZE, WORD_SEARCH_WORDS } from '../word-search';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion } from '../generator';
import { isAnswerCorrect, isClientAnswerCorrect } from '../answers';
import { publicQuestion } from '@/lib/duels/rules';

const usable = searchableWords(WORDS.map(word => ({ ...word, meaning: word.meaning ?? '' })));
const letters = CHARACTERS.map(char => char.japanese_character);

describe('caça-palavras 5x5', () => {
  it('só usa palavras de kana simples, de 2 a 5 letras e com significado', () => {
    expect(usable.length).toBeGreaterThan(10);
    for (const word of usable) {
      expect(word.kana).toMatch(/^[ぁ-ゖ]{2,5}$/);
      expect(word.kana).not.toMatch(/[ゃゅょぁぃぅぇぉっゎ]/);
      expect(word.meaning).toBeTruthy();
    }
  });

  it('esconde 4 palavras, cada uma exatamente uma vez, numa grade 5x5', () => {
    for (let i = 0; i < 200; i++) {
      const board = createWordSearch(usable, letters)!;
      expect(board).not.toBeNull();
      expect(board.size).toBe(WORD_SEARCH_SIZE);
      expect(board.cells).toHaveLength(WORD_SEARCH_SIZE ** 2);
      expect(board.words).toHaveLength(WORD_SEARCH_WORDS);
      expect(new Set(board.words.map(word => word.kana)).size).toBe(WORD_SEARCH_WORDS);
      for (const word of board.words) expect(findInGrid(board.cells, word.kana), word.kana).toBe(1);
    }
  });

  it('as palavras aparecem em várias direções, inclusive de trás para frente e na diagonal', () => {
    const seen = new Set<string>();
    const n = WORD_SEARCH_SIZE;
    for (let i = 0; i < 300; i++) {
      const board = createWordSearch(usable, letters)!;
      for (const word of board.words) for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const chars = [...word.kana];
        for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
          const er = row + dr * (chars.length - 1), ec = col + dc * (chars.length - 1);
          if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
          if (chars.every((c, k) => board.cells[(row + dr * k) * n + col + dc * k] === c)) seen.add(`${dr},${dc}`);
        }
      }
    }
    expect(seen.size).toBe(8);
  });

  it('prioriza a palavra pedida e não monta com poucas palavras', () => {
    const priority = usable[3];
    for (let i = 0; i < 20; i++) expect(createWordSearch(usable, letters, priority)!.words.map(word => word.kana)).toContain(priority.kana);
    expect(createWordSearch(usable.slice(0, 3), letters)).toBeNull();
    expect(createWordSearch(usable, ['あ'])).toBeNull();
  });

  it('o gerador cria a questão e a resposta é conferida no cliente e no servidor', () => {
    const chars = getCumulativeCharacters('hiragana-linha-r'), words = getCumulativeWords('hiragana-linha-r');
    const [question] = generateExerciseQuestions('mixed', 1, chars, words, { onlyKind: 'word-search' });
    expect(question.kind).toBe('word-search');
    expect(question.wordSearch!.words).toHaveLength(4);
    const answer = question.correctAnswer;
    const client = toClientQuestion(question);
    expect(client.wordSearch).toEqual(question.wordSearch);
    expect(isClientAnswerCorrect(client.format, answer, client.acceptedHashes)).toBe(true);
    expect(isAnswerCorrect(question.format, answer, question.accepted)).toBe(true);
    expect(isAnswerCorrect(question.format, 'あ,い', question.accepted)).toBe(false);
  });

  it('a resposta exige os trechos da grade, não só a lista de palavras', () => {
    const chars = getCumulativeCharacters('hiragana-linha-r'), words = getCumulativeWords('hiragana-linha-r');
    const [question] = generateExerciseQuestions('mixed', 1, chars, words, { onlyKind: 'word-search' });
    const listOnly = question.wordSearch!.words.map(word => word.kana).sort().join(',');
    expect(isAnswerCorrect(question.format, listOnly, question.accepted)).toBe(false);
    expect(question.correctAnswer).toMatch(/:[0-9]+-[0-9]+/);
    // Sentido do arrasto não muda a resposta.
    expect(wordSearchAnswer([{ kana: 'あい', start: 7, end: 2 }])).toBe(wordSearchAnswer([{ kana: 'あい', start: 2, end: 7 }]));
  });

  it('nos duelos esconde só 3 palavras e o servidor não vaza o gabarito', () => {
    const chars = getCumulativeCharacters('hiragana-linha-r'), words = getCumulativeWords('hiragana-linha-r');
    for (let i = 0; i < 20; i++) {
      const [question] = generateExerciseQuestions('mixed', 1, chars, words, { onlyKind: 'word-search', wordSearch: { words: 3 } });
      expect(question.wordSearch!.words).toHaveLength(3);
      const publicOne = publicQuestion(question);
      expect(publicOne.wordSearch!.words).toHaveLength(3);
      expect(JSON.stringify(publicOne)).not.toContain(question.correctAnswer);
      expect(publicOne).not.toHaveProperty('accepted');
    }
  });

  it('não entra quando as conexões estão desligadas', () => {
    const chars = getCumulativeCharacters('hiragana-linha-r'), words = getCumulativeWords('hiragana-linha-r');
    expect(() => generateExerciseQuestions('mixed', 1, chars, words, { onlyKind: 'word-search', connections: false })).toThrow();
  });
});
