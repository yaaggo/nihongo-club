import { CHARACTERS, WORDS, MODULES } from '@/lib/content/data';
import type { LearningContent } from '@/lib/content/repository';
import { ExerciseType, Character, Word } from '@/types';
import { QuestionFormat } from './answers';

export function getCumulativeCharacters(moduleId: string, content = { MODULES, CHARACTERS } as Pick<LearningContent, 'MODULES' | 'CHARACTERS'>): Character[] {
  const { MODULES, CHARACTERS } = content;
  const currentModule = MODULES.find((m) => m.id === moduleId);
  if (!currentModule) {
    const direct = CHARACTERS.filter((c) => c.module_id === moduleId);
    return direct;
  }
  const allowedModuleIds = new Set(
    MODULES.filter(
      (m) => m.stage_id === currentModule.stage_id && m.order_index <= currentModule.order_index
    ).map((m) => m.id)
  );
  return CHARACTERS.filter((c) => allowedModuleIds.has(c.module_id));
}

export function getCumulativeWords(moduleId: string, content = { MODULES, WORDS } as Pick<LearningContent, 'MODULES' | 'WORDS'>): Word[] {
  const { MODULES, WORDS } = content;
  const currentModule = MODULES.find((m) => m.id === moduleId);
  if (!currentModule) {
    const direct = WORDS.filter((w) => w.module_id === moduleId);
    return direct;
  }
  const allowedModuleIds = new Set(
    MODULES.filter(
      (m) => m.stage_id === currentModule.stage_id && m.order_index <= currentModule.order_index
    ).map((m) => m.id)
  );
  return WORDS.filter((w) => allowedModuleIds.has(w.module_id));
}

export type QuestionKind =
  | 'char-choice-romaji'
  | 'char-type-romaji'
  | 'audio-choice-romaji'
  | 'romaji-choice-char'
  | 'romaji-tiles-chars'
  | 'audio-choice-char'
  | 'word-choice-romaji'
  | 'word-type-romaji'
  | 'word-type-meaning'
  | 'meaning-tiles-word'
  | 'romaji-tiles-word';

export interface GeneratedQuestion {
  id: string;
  kind: QuestionKind;
  format: QuestionFormat;
  prompt: string;
  promptSubtext?: string;
  type: 'char_to_romaji' | 'romaji_to_char';
  /** Áudio para pronúncia sob demanda ou exercício sonoro puro */
  audioPrompt?: string;
  /** Alternativas (choice) ou peças do teclado virtual (tiles); vazio quando se digita. */
  options: string[];
  /** Respostas aceitas. O servidor é o único que as conhece. */
  accepted: string[];
  /** Resposta principal, mostrada como gabarito depois de responder. */
  correctAnswer: string;
}

export interface ClientQuestion {
  id: string;
  kind?: QuestionKind;
  format: QuestionFormat;
  prompt: string;
  promptSubtext?: string;
  type: 'char_to_romaji' | 'romaji_to_char';
  audioPrompt?: string;
  options: string[];
}

export function toClientQuestion(q: GeneratedQuestion): ClientQuestion {
  return {
    id: q.id,
    kind: q.kind,
    format: q.format,
    prompt: q.prompt,
    promptSubtext: q.promptSubtext,
    type: q.type,
    audioPrompt: q.audioPrompt,
    options: q.options,
  };
}

function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const pickOne = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

const CHAR_KINDS: QuestionKind[] = [
  'char-choice-romaji',
  'char-type-romaji',
  'audio-choice-romaji',
];

const REVERSE_KINDS: QuestionKind[] = [
  'romaji-choice-char',
  'romaji-tiles-chars',
  'audio-choice-char',
];

const WORD_KINDS: QuestionKind[] = [
  'word-choice-romaji',
  'word-type-romaji',
  'word-type-meaning',
  'meaning-tiles-word',
  'romaji-tiles-word',
];

const ALL_KINDS: QuestionKind[] = [...CHAR_KINDS, ...REVERSE_KINDS, ...WORD_KINDS];

const KINDS_BY_EXERCISE: Record<ExerciseType, QuestionKind[]> = {
  char_to_romaji: CHAR_KINDS,
  romaji_to_char: REVERSE_KINDS,
  word: WORD_KINDS,
  mixed: ALL_KINDS,
};

const isWordKind = (kind: QuestionKind) => WORD_KINDS.includes(kind);

/**
 * Peças para teclado virtual de montagem: contém TODOS os caracteres do módulo
 * (sem dar dicas visuais do que sobra) e garante que repetições da resposta sejam formáveis.
 */
export function tilesFor(answer: string, allKana: string[]): string[] {
  const answerChars = [...answer];
  const keys = [...allKana];
  for (const ch of answerChars) {
    const needed = answerChars.filter((c) => c === ch).length;
    const have = keys.filter((c) => c === ch).length;
    if (needed > have) {
      for (let k = 0; k < needed - have; k++) {
        keys.push(ch);
      }
    }
  }
  return shuffleArray(keys);
}

interface Source {
  characters: Character[];
  words: Word[];
}

function build(kind: QuestionKind, id: string, source: Source, item: Character | Word, secondChar?: Character): GeneratedQuestion {
  const allKana = source.characters.map((c) => c.japanese_character);
  const allRomaji = source.characters.map((c) => c.romaji);

  switch (kind) {
    case 'char-choice-romaji': {
      const char = item as Character;
      return {
        id,
        kind,
        format: 'choice',
        type: 'char_to_romaji',
        prompt: char.japanese_character,
        promptSubtext: 'Qual é o romaji correspondente?',
        audioPrompt: char.japanese_character,
        options: shuffleArray(allRomaji),
        accepted: [char.romaji],
        correctAnswer: char.romaji,
      };
    }
    case 'char-type-romaji': {
      const char = item as Character;
      return {
        id,
        kind,
        format: 'typed',
        type: 'char_to_romaji',
        prompt: char.japanese_character,
        promptSubtext: 'Digite o romaji deste caractere',
        audioPrompt: char.japanese_character,
        options: [],
        accepted: [char.romaji],
        correctAnswer: char.romaji,
      };
    }
    case 'audio-choice-romaji': {
      const char = item as Character;
      return {
        id,
        kind,
        format: 'choice',
        type: 'char_to_romaji',
        prompt: char.japanese_character,
        promptSubtext: 'Ouça o áudio e selecione a leitura correspondente:',
        audioPrompt: char.japanese_character,
        options: shuffleArray(allRomaji),
        accepted: [char.romaji],
        correctAnswer: char.romaji,
      };
    }
    case 'romaji-choice-char': {
      const char = item as Character;
      return {
        id,
        kind,
        format: 'choice',
        type: 'romaji_to_char',
        prompt: char.romaji,
        promptSubtext: 'Qual é o caractere Hiragana correspondente?',
        audioPrompt: char.japanese_character,
        options: shuffleArray(allKana),
        accepted: [char.japanese_character],
        correctAnswer: char.japanese_character,
      };
    }
    case 'audio-choice-char': {
      const char = item as Character;
      return {
        id,
        kind,
        format: 'choice',
        type: 'romaji_to_char',
        prompt: char.japanese_character,
        promptSubtext: 'Ouça o som e selecione o caractere correto:',
        audioPrompt: char.japanese_character,
        options: shuffleArray(allKana),
        accepted: [char.japanese_character],
        correctAnswer: char.japanese_character,
      };
    }
    case 'romaji-tiles-chars': {
      const first = item as Character;
      const second = secondChar ?? first;
      const answer = first.japanese_character + second.japanese_character;
      return {
        id,
        kind,
        format: 'tiles',
        type: 'romaji_to_char',
        prompt: first.romaji + second.romaji,
        promptSubtext: 'Toque nos hiraganas na ordem certa',
        options: tilesFor(answer, allKana),
        accepted: [answer],
        correctAnswer: answer,
      };
    }
    case 'word-choice-romaji': {
      const word = item as Word;
      const distractors = shuffleArray(source.words.filter((w) => w.id !== word.id).map((w) => w.romaji)).slice(0, 4);
      return {
        id, kind, format: 'choice', type: 'char_to_romaji', prompt: word.kana,
        promptSubtext: 'Como se lê esta palavra?',
        options: shuffleArray([word.romaji, ...distractors]), accepted: [word.romaji], correctAnswer: word.romaji,
      };
    }
    case 'word-type-romaji': {
      const word = item as Word;
      return {
        id, kind, format: 'typed', type: 'char_to_romaji', prompt: word.kana,
        promptSubtext: 'Digite a leitura em romaji',
        options: [], accepted: [word.romaji], correctAnswer: word.romaji,
      };
    }
    case 'word-type-meaning': {
      const word = item as Word;
      return {
        id, kind, format: 'typed', type: 'char_to_romaji', prompt: word.kana,
        promptSubtext: 'Digite o significado em português',
        options: [], accepted: [word.meaning, ...(word.aliases ?? [])], correctAnswer: word.meaning,
      };
    }
    case 'meaning-tiles-word': {
      const word = item as Word;
      return {
        id, kind, format: 'tiles', type: 'romaji_to_char', prompt: word.meaning,
        promptSubtext: 'Monte a palavra com os hiraganas',
        options: tilesFor(word.kana, allKana), accepted: [word.kana], correctAnswer: word.kana,
      };
    }
    case 'romaji-tiles-word': {
      const word = item as Word;
      return {
        id, kind, format: 'tiles', type: 'romaji_to_char', prompt: word.romaji,
        promptSubtext: 'Monte a palavra com os hiraganas',
        options: tilesFor(word.kana, allKana), accepted: [word.kana], correctAnswer: word.kana,
      };
    }
  }
}

/** Sorteia itens sem repetir enquanto houver alternativa, reabastecendo quando acabar. */
function makeDrawer<T>(items: T[]) {
  let pool: T[] = [];
  return () => {
    if (pool.length === 0) pool = shuffleArray(items);
    return pool.pop() as T;
  };
}

export function generateExerciseQuestions(
  exerciseType: ExerciseType,
  count = 5,
  availableCharacters: Character[] = CHARACTERS,
  availableWords: Word[] = WORDS
): GeneratedQuestion[] {
  const source: Source = { characters: availableCharacters, words: availableWords };
  const kinds = KINDS_BY_EXERCISE[exerciseType] ?? ALL_KINDS;

  // Cada rodada usa todos os formatos uma vez, em ordem aleatória, para cobrir a variedade.
  const sequence: QuestionKind[] = [];
  while (sequence.length < count) sequence.push(...shuffleArray(kinds));
  sequence.length = count;

  const nextChar = makeDrawer(availableCharacters);
  const nextWord = makeDrawer(availableWords);

  return sequence.map((kind, index) => {
    const item = isWordKind(kind) ? nextWord() : nextChar();
    const second = kind === 'romaji-tiles-chars' ? nextChar() : undefined;
    return build(kind, `q_${index}_${kind}_${item.id}`, source, item, second);
  });
}

/** Desafio por sobrevivência (3 erros): só múltipla escolha com caracteres, como sempre foi. */
export function generateSingleChallengeQuestion(
  lastCharacterId?: string,
  availableCharacters: Character[] = CHARACTERS
): GeneratedQuestion {
  const pool =
    availableCharacters.length > 1 && lastCharacterId
      ? availableCharacters.filter((c) => c.id !== lastCharacterId)
      : availableCharacters;

  const char = pickOne(pool);
  const kind: QuestionKind = Math.random() > 0.5 ? 'romaji-choice-char' : 'char-choice-romaji';
  return build(kind, `${char.id}_${Date.now()}`, { characters: availableCharacters, words: WORDS }, char);
}

/** Modo Tempo: perguntas ilimitadas, sorteando entre todos os formatos. */
export function generateTimeModeQuestion(
  lastId?: string,
  availableCharacters: Character[] = CHARACTERS,
  availableWords: Word[] = WORDS
): GeneratedQuestion {
  const source: Source = { characters: availableCharacters, words: availableWords };
  for (let attempt = 0; attempt < 5; attempt++) {
    const kind = pickOne(ALL_KINDS);
    const item = isWordKind(kind) ? pickOne(availableWords) : pickOne(availableCharacters);
    const second = kind === 'romaji-tiles-chars' ? pickOne(availableCharacters) : undefined;
    const id = `t_${Date.now()}_${Math.floor(Math.random() * 1e6)}_${kind}_${item.id}`;
    if (id !== lastId) return build(kind, id, source, item, second);
  }
  return build('char-choice-romaji', `t_${Date.now()}_fallback`, source, availableCharacters[0]);
}
