import { makeRecentDrawer, makeWeightedDrawer, wordUsefulness } from './sampling';
import { CHARACTERS, WORDS, MODULES } from '@/lib/content/data';
import type { LearningContent } from '@/lib/content/repository';
import { ExerciseType, Character, Word, Module } from '@/types';
import { QuestionFormat, hashAnswer } from './answers';
import { QUESTION_DIFFICULTY, difficultyAt, type DifficultyLevel, type DifficultyProfile, type QuestionKind } from './difficulty';
export type { QuestionKind } from './difficulty';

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

export interface GeneratedQuestion {
  id: string;
  kind: QuestionKind;
  difficulty?: DifficultyLevel;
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
  difficulty?: DifficultyLevel;
  format: QuestionFormat;
  prompt: string;
  promptSubtext?: string;
  type: 'char_to_romaji' | 'romaji_to_char';
  audioPrompt?: string;
  options: string[];
  acceptedHashes?: string[];
}

export function toClientQuestion(q: GeneratedQuestion): ClientQuestion {
  return {
    id: q.id,
    kind: q.kind,
    difficulty: q.difficulty,
    format: q.format,
    prompt: q.prompt,
    promptSubtext: q.promptSubtext,
    type: q.type,
    audioPrompt: q.audioPrompt,
    options: q.options,
    acceptedHashes: q.accepted?.map((ans) => hashAnswer(ans, q.format)),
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
  'word-choice-meaning',
  'word-type-romaji',
  'word-type-meaning',
  'meaning-tiles-word',
  'romaji-tiles-word',
  'audio-choice-meaning',
  'audio-type-word',
  'audio-tiles-word',
];

const ALL_KINDS: QuestionKind[] = [...CHAR_KINDS, ...REVERSE_KINDS, ...WORD_KINDS, 'sequence-type-romaji', 'audio-type-sequence'];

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

function buildBase(kind: QuestionKind, id: string, source: Source, item: Character | Word, secondChar?: Character, thirdChar?: Character): GeneratedQuestion {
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
      const answer = [first, second, ...(thirdChar ? [thirdChar] : [])].map((c) => c.japanese_character).join('');
      return {
        id,
        kind,
        format: 'tiles',
        type: 'romaji_to_char',
        prompt: [first, second, ...(thirdChar ? [thirdChar] : [])].map((c) => c.romaji).join(''),
        promptSubtext: 'Toque nos hiraganas na ordem certa',
        options: tilesFor(answer, allKana),
        accepted: [answer],
        correctAnswer: answer,
      };
    }
    case 'sequence-type-romaji':
    case 'audio-type-sequence': {
      const sequence = [item as Character, secondChar ?? item as Character, thirdChar ?? secondChar ?? item as Character];
      const kana = sequence.map((c) => c.japanese_character).join('');
      const answer = sequence.map((c) => c.romaji).join('');
      return { id, kind, format: 'typed', type: 'char_to_romaji', prompt: kana,
        promptSubtext: kind === 'audio-type-sequence' ? 'Ouça a sequência e digite o romaji, na ordem certa' : 'Digite a leitura completa desta sequência',
        audioPrompt: kind === 'audio-type-sequence' ? kana : undefined,
        options: [], accepted: [answer], correctAnswer: answer };
    }
    case 'word-choice-meaning':
    case 'audio-choice-meaning': {
      const word = item as Word;
      const wordPool = source.words;
      const others = [...new Set(wordPool.filter((w) => w.meaning !== word.meaning).map((w) => w.meaning))];
      return { id, kind, format: 'choice', type: 'char_to_romaji', prompt: word.kana,
        promptSubtext: kind === 'audio-choice-meaning' ? 'Ouça a palavra e escolha o significado' : 'O que esta palavra significa?',
        audioPrompt: kind === 'audio-choice-meaning' ? word.kana : undefined,
        options: shuffleArray([word.meaning, ...shuffleArray(others).slice(0, 4)]), accepted: [word.meaning], correctAnswer: word.meaning };
    }
    case 'audio-type-word': {
      const word = item as Word;
      return { id, kind, format: 'typed', type: 'char_to_romaji', prompt: word.kana,
        promptSubtext: 'Ouça a palavra e digite a leitura em romaji', audioPrompt: word.kana,
        options: [], accepted: [word.romaji], correctAnswer: word.romaji };
    }
    case 'audio-tiles-word': {
      const word = item as Word;
      return { id, kind, format: 'tiles', type: 'romaji_to_char', prompt: word.kana,
        promptSubtext: 'Ouça a palavra e monte os hiraganas na ordem certa', audioPrompt: word.kana,
        options: tilesFor(word.kana, allKana), accepted: [word.kana], correctAnswer: word.kana };
    }
    case 'word-choice-romaji': {
      const word = item as Word;
      const wordPool = source.words;
      const distractors = shuffleArray(wordPool.filter((w) => w.id !== word.id).map((w) => w.romaji)).slice(0, 4);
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

function build(kind: QuestionKind, id: string, source: Source, item: Character | Word, secondChar?: Character, thirdChar?: Character): GeneratedQuestion {
  return { ...buildBase(kind, id, source, item, secondChar, thirdChar), difficulty: QUESTION_DIFFICULTY[kind] };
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
  availableWords: Word[] = WORDS,
  options: { profile?: DifficultyProfile; currentModuleId?: string; modules?: Module[] } = {}
): GeneratedQuestion[] {
  if (count <= 0) return [];
  if (!availableCharacters.length) throw new Error('O exercício precisa de caracteres disponíveis.');

  const modules = options.modules ?? MODULES;
  // Determina o módulo ativo da rodada
  const allModuleIds = [...new Set(availableCharacters.map((c) => c.module_id))];
  const targetModuleId =
    options.currentModuleId ??
    (allModuleIds.length === 1
      ? allModuleIds[0]
      : modules.filter((m) => allModuleIds.includes(m.id)).sort((a, b) => b.order_index - a.order_index)[0]?.id ??
        allModuleIds[0]);

  const recentFinal = exerciseType === 'mixed' && options.profile === 'progressive' && (modules.find((m) => m.id === targetModuleId)?.order_index ?? 0) >= 4;
  const usefulWords = exerciseType === 'word' && options.profile === 'progressive';

  const focusChars = availableCharacters.filter((c) => c.module_id === targetModuleId);
  const activeFocusChars = focusChars.length > 0 ? focusChars : availableCharacters;
  const previousChars = availableCharacters.filter((c) => c.module_id !== targetModuleId);

  const focusKanaSet = new Set(activeFocusChars.map((c) => c.japanese_character));
  const previousKanaSet = new Set(previousChars.map((c) => c.japanese_character));

  // Treinos do módulo exigem sua sílaba; os futuros finais também revisam palavras antigas completas.
  const candidateWords = availableWords.filter((w) =>
    [...w.kana].some((k) => focusKanaSet.has(k))
  );
  const validWords = recentFinal ? availableWords : candidateWords.length > 0 ? candidateWords : availableWords;

  // Palavras puras (apenas caracteres do módulo ativo) e misturadas (módulo ativo + módulos anteriores)
  const pureWords = validWords.filter((w) =>
    [...w.kana].every((k) => focusKanaSet.has(k))
  );
  const mixedWords = validWords.filter((w) =>
    [...w.kana].some((k) => previousKanaSet.has(k))
  );

  const kinds = (KINDS_BY_EXERCISE[exerciseType] ?? ALL_KINDS).filter((kind) => !isWordKind(kind) || validWords.length > 0);

  const sequence: QuestionKind[] = [];
  if (options.profile === 'progressive') {
    const drawers = new Map<DifficultyLevel, () => QuestionKind>();
    for (const level of [1, 2, 3, 4] as DifficultyLevel[]) {
      const pool = kinds.filter((kind) => QUESTION_DIFFICULTY[kind] === level);
      if (pool.length) drawers.set(level, makeDrawer(pool));
    }
    for (let i = 0; i < count; i++) {
      const target = difficultyAt(i, count);
      const level = [...drawers.keys()].filter((level) => level <= target).at(-1) ?? [...drawers.keys()][0];
      sequence.push(drawers.get(level)!());
    }
  } else {
    while (sequence.length < count) sequence.push(...shuffleArray(kinds));
    sequence.length = count;
    // Even short mixed rounds cover every available response format.
    const format = (kind: QuestionKind) => kind.includes('tiles') ? 'tiles' : kind.includes('type') ? 'typed' : 'choice';
    const formats = [...new Set(kinds.map(format))];
    if (count >= formats.length) for (const missing of formats) {
      if (sequence.some((kind) => format(kind) === missing)) continue;
      const index = sequence.findIndex((kind) => sequence.filter((other) => format(other) === format(kind)).length > 1);
      sequence[index] = kinds.find((kind) => format(kind) === missing)!;
    }
  }

  // Drawers
  const nextFocusChar = makeDrawer(activeFocusChars);
  const nextAllChar = makeDrawer(availableCharacters);

  const nextPureWord = pureWords.length > 0 ? makeDrawer(pureWords) : makeDrawer(validWords);
  const nextMixedWord = mixedWords.length > 0 ? makeDrawer(mixedWords) : makeDrawer(validWords);

  const wordCount = sequence.filter(isWordKind).length;
  const charCount = sequence.length-wordCount;
  const nextRecentWord = recentFinal && validWords.length ? makeRecentDrawer(validWords, wordCount, targetModuleId, modules, wordUsefulness) : undefined;
  const nextUsefulWord = usefulWords && validWords.length ? makeWeightedDrawer(validWords, wordUsefulness) : undefined;
  const nextRecentChar = recentFinal ? makeRecentDrawer(availableCharacters, charCount, targetModuleId, modules) : undefined;
  const nextSequenceChar = recentFinal ? makeRecentDrawer(availableCharacters, Math.max(1,charCount*2), targetModuleId, modules) : undefined;

  // ~65% inicial focado exclusivamente no módulo ativo; ~35% final misturando com módulos anteriores
  const earlyCutoff = previousChars.length > 0 ? Math.floor(count * 0.65) : count;

  return sequence.map((kind, index) => {
    const isEarly = index < earlyCutoff;
    const isWord = isWordKind(kind);

    let item: Character | Word;
    let second: Character | undefined;
    let third: Character | undefined;

    if (isWord) {
      item = recentFinal ? nextRecentWord!() : usefulWords ? nextUsefulWord!() : isEarly ? nextPureWord() : nextMixedWord();
    } else {
      // Os treinos focam no módulo; os futuros finais distribuem o conteúdo pela janela de revisão.
      item = recentFinal ? nextRecentChar!() : nextFocusChar();
      const chain = kind === 'romaji-tiles-chars' || kind === 'sequence-type-romaji' || kind === 'audio-type-sequence';
      if (chain) {
        if (recentFinal) {
          second = nextSequenceChar!();
          third = nextSequenceChar!();
        } else if (isEarly) {
          second = nextFocusChar();
          third = (options.profile === 'progressive' || kind !== 'romaji-tiles-chars') ? nextFocusChar() : undefined;
        } else {
          second = nextAllChar();
          third = (options.profile === 'progressive' || kind !== 'romaji-tiles-chars') ? nextAllChar() : undefined;
        }
      }
    }

    const questionSource: Source = isEarly && !recentFinal && !usefulWords
      ? { characters: activeFocusChars, words: pureWords.length > 0 ? pureWords : validWords }
      : { characters: availableCharacters, words: validWords };

    return build(kind, `q_${index}_${kind}_${item.id}`, questionSource, item, second, third);
  });
}

/** Desafio por sobrevivência (3 erros): só múltipla escolha com caracteres, priorizando o módulo ativo */
export function generateSingleChallengeQuestion(
  lastCharacterId?: string,
  availableCharacters: Character[] = CHARACTERS,
  options: { currentModuleId?: string } = {}
): GeneratedQuestion {
  const allModuleIds = [...new Set(availableCharacters.map((c) => c.module_id))];
  const targetModuleId =
    options.currentModuleId ??
    (allModuleIds.length === 1
      ? allModuleIds[0]
      : MODULES.filter((m) => allModuleIds.includes(m.id)).sort((a, b) => b.order_index - a.order_index)[0]?.id ??
        allModuleIds[0]);

  const focusChars = availableCharacters.filter((c) => c.module_id === targetModuleId);
  const activeFocusChars = focusChars.length > 0 ? focusChars : availableCharacters;

  const pool =
    activeFocusChars.length > 1 && lastCharacterId
      ? activeFocusChars.filter((c) => c.id !== lastCharacterId)
      : activeFocusChars;

  const char = pickOne(pool);
  const kind: QuestionKind = Math.random() > 0.5 ? 'romaji-choice-char' : 'char-choice-romaji';
  return build(kind, `${char.id}_${Date.now()}`, { characters: availableCharacters, words: WORDS }, char);
}

/** Modo Tempo: perguntas ilimitadas, sorteando entre todos os formatos com foco no módulo ativo */
export function generateTimeModeQuestion(
  lastId?: string,
  availableCharacters: Character[] = CHARACTERS,
  availableWords: Word[] = WORDS,
  options: { currentModuleId?: string } = {}
): GeneratedQuestion {
  const allModuleIds = [...new Set(availableCharacters.map((c) => c.module_id))];
  const targetModuleId =
    options.currentModuleId ??
    (allModuleIds.length === 1
      ? allModuleIds[0]
      : MODULES.filter((m) => allModuleIds.includes(m.id)).sort((a, b) => b.order_index - a.order_index)[0]?.id ??
        allModuleIds[0]);

  const focusChars = availableCharacters.filter((c) => c.module_id === targetModuleId);
  const activeFocusChars = focusChars.length > 0 ? focusChars : availableCharacters;
  const focusKanaSet = new Set(activeFocusChars.map((c) => c.japanese_character));

  const moduleWords = availableWords.filter((w) =>
    [...w.kana].some((k) => focusKanaSet.has(k))
  );
  const validWords = moduleWords.length > 0 ? moduleWords : availableWords;

  const source: Source = { characters: availableCharacters, words: validWords };
  for (let attempt = 0; attempt < 10; attempt++) {
    const kind = pickOne(ALL_KINDS);
    if (isWordKind(kind) && validWords.length === 0) continue;

    const item = isWordKind(kind) ? pickOne(validWords) : pickOne(activeFocusChars);
    const second = ['romaji-tiles-chars', 'sequence-type-romaji', 'audio-type-sequence'].includes(kind) ? pickOne(availableCharacters) : undefined;
    const third = ['sequence-type-romaji', 'audio-type-sequence'].includes(kind) ? pickOne(availableCharacters) : undefined;
    const id = `t_${Date.now()}_${Math.floor(Math.random() * 1e6)}_${kind}_${item.id}`;
    if (id !== lastId) return build(kind, id, source, item, second, third);
  }
  return build('char-choice-romaji', `t_${Date.now()}_fallback`, source, activeFocusChars[0]);
}
