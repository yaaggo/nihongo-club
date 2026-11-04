import { describe, it, expect } from 'vitest';
import {
  MODULES,
  CHARACTERS,
  WORDS,
  EXERCISES,
  STAGE_CHALLENGES,
} from '@/lib/content/data';

describe('Módulo 2 (Linha K) - Conteúdo no Banco de Dados', () => {
  it('disponibiliza o módulo hiragana-linha-k com status ativo', () => {
    const mod = MODULES.find((m) => m.id === 'hiragana-linha-k');
    expect(mod).toBeDefined();
    expect(mod?.is_available).toBe(true);
    expect(mod?.order_index).toBe(2);
    expect(mod?.stage_id).toBe('hiragana');
    expect(mod?.slug).toBe('linha-k');
  });

  it('cadastra os 5 caracteres da Linha K com ordem, mnemônica e stroke_count', () => {
    const kChars = CHARACTERS.filter((c) => c.module_id === 'hiragana-linha-k');
    expect(kChars).toHaveLength(5);

    const expectedChars = [
      {
        id: 'hiragana-ka',
        japanese_character: 'か',
        romaji: 'ka',
        stroke_count: 3,
        order_index: 1,
        mnemonic: 'Um homem usando força com uma picareta cortando uma pedra ("ka-pow!").',
      },
      {
        id: 'hiragana-ki',
        japanese_character: 'き',
        romaji: 'ki',
        stroke_count: 4,
        order_index: 2,
        mnemonic: 'Uma chave dourada antiga (key) com dois dentes transversais.',
      },
      {
        id: 'hiragana-ku',
        japanese_character: 'く',
        romaji: 'ku',
        stroke_count: 1,
        order_index: 3,
        mnemonic: 'O bico pontudo de um pássaro cuco gritando "ku!".',
      },
      {
        id: 'hiragana-ke',
        japanese_character: 'け',
        romaji: 'ke',
        stroke_count: 3,
        order_index: 4,
        mnemonic: 'Um guerreiro em postura firme segurando uma espada de bambu (kendo).',
      },
      {
        id: 'hiragana-ko',
        japanese_character: 'こ',
        romaji: 'ko',
        stroke_count: 2,
        order_index: 5,
        mnemonic: 'Dois peixes carpa (koi) nadando em círculos paralelos.',
      },
    ];

    expectedChars.forEach((expected) => {
      const char = kChars.find((c) => c.id === expected.id);
      expect(char).toBeDefined();
      expect(char?.japanese_character).toBe(expected.japanese_character);
      expect(char?.romaji).toBe(expected.romaji);
      expect(char?.stroke_count).toBe(expected.stroke_count);
      expect(char?.order_index).toBe(expected.order_index);
      expect(char?.mnemonic).toBe(expected.mnemonic);
      expect(char?.pronunciation).toBeTruthy();
    });
  });

  it('cadastra 14 palavras cumulativas para a Linha K usando apenas {あ,い,う,え,お,か,き,く,け,こ}', () => {
    const kWords = WORDS.filter((w) => w.module_id === 'hiragana-linha-k');
    expect(kWords).toHaveLength(14);

    const pureKRanges = /^[かきくけこ]+$/;
    const pureKWords = kWords.filter((w) => pureKRanges.test(w.kana));
    const mixedKWords = kWords.filter((w) => !pureKRanges.test(w.kana));
    expect(pureKWords.length).toBeGreaterThanOrEqual(4);
    expect(mixedKWords.length).toBeGreaterThanOrEqual(10);

    const allowedKana = new Set(['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ']);
    const allowedRegex = /^[あいうえおかきくけこ]+$/;

    for (const word of kWords) {
      expect(word.kana).toMatch(allowedRegex);
      for (const char of word.kana) {
        expect(allowedKana.has(char)).toBe(true);
      }
      expect(word.romaji).toBeTruthy();
      expect(word.meaning).toBeTruthy();
      expect(word.aliases).toBeDefined();
      expect(word.aliases!.length).toBeGreaterThan(0);
    }

    // Valida a presença de palavras com 3 e 4 caracteres
    const threeKanaWords = kWords.filter((w) => w.kana.length === 3);
    const fourKanaWords = kWords.filter((w) => w.kana.length === 4);

    expect(threeKanaWords.length).toBeGreaterThanOrEqual(4);
    expect(fourKanaWords.length).toBeGreaterThanOrEqual(1);

    const ookii = kWords.find((w) => w.id === 'word-k-ookii');
    expect(ookii).toBeDefined();
    expect(ookii?.kana).toBe('おおきい');
    expect(ookii?.romaji).toBe('ookii');
    expect(ookii?.meaning).toBe('grande');

    const expectedIds = [
      'word-k-kiku',
      'word-k-koko',
      'word-k-kaku',
      'word-k-koke',
      'word-k-kao',
      'word-k-eki',
      'word-k-aki',
      'word-k-ike',
      'word-k-koe',
      'word-k-akai',
      'word-k-kioku',
      'word-k-keiko',
      'word-k-kikai',
      'word-k-ookii',
    ];

    expect(kWords.map((w) => w.id)).toEqual(expectedIds);
  });

  it('cadastra os 4 exercícios do Módulo 2 com volumes de questões aumentados', () => {
    const kExercises = EXERCISES.filter((e) => e.module_id === 'hiragana-linha-k');
    expect(kExercises).toHaveLength(4);

    const expectedExercises = [
      {
        id: 'ex-hiragana-k-char-romaji',
        slug: 'leitura-linha-k',
        title: 'Leitura em Romaji (Linha K)',
        exercise_type: 'char_to_romaji',
        question_count: 10,
        order_index: 1,
        is_available: true,
      },
      {
        id: 'ex-hiragana-k-romaji-char',
        slug: 'identificacao-linha-k',
        title: 'Reconhecimento de Caracteres (Linha K)',
        exercise_type: 'romaji_to_char',
        question_count: 10,
        order_index: 2,
        is_available: true,
      },
      {
        id: 'ex-hiragana-k-words-speedrun',
        slug: 'palavras-contra-o-tempo',
        title: 'Palavras contra o tempo',
        exercise_type: 'word',
        question_count: 20,
        order_index: 3,
        is_available: true,
      },
      {
        id: 'ex-hiragana-k-final',
        slug: 'desafio-final-progressivo',
        title: 'Desafio final',
        exercise_type: 'mixed',
        question_count: 40,
        order_index: 4,
        is_available: true,
      },
    ];

    expectedExercises.forEach((expected) => {
      const ex = kExercises.find((e) => e.id === expected.id);
      expect(ex).toBeDefined();
      expect(ex?.slug).toBe(expected.slug);
      expect(ex?.title).toBe(expected.title);
      expect(ex?.exercise_type).toBe(expected.exercise_type);
      expect(ex?.question_count).toBe(expected.question_count);
      expect(ex?.order_index).toBe(expected.order_index);
      expect(ex?.is_available).toBe(expected.is_available);
    });
  });

  it('cadastra o desafio de tempo challenge-linha-k-tempo de 60 segundos', () => {
    const challenge = STAGE_CHALLENGES.find((c) => c.id === 'challenge-linha-k-tempo');
    expect(challenge).toBeDefined();
    expect(challenge?.stage_id).toBe('hiragana');
    expect(challenge?.slug).toBe('modo-tempo-linha-k');
    expect(challenge?.title).toBe('Modo Tempo — Linha K');
    expect(challenge?.description).toBe('Responda o máximo que conseguir em 60 segundos com conteúdos da Linha K e Vogais.');
    expect(challenge?.max_errors).toBe(1);
    expect(challenge?.time_limit_ms).toBe(60000);
    expect(challenge?.is_available).toBe(true);
  });
});
