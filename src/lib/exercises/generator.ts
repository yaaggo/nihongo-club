import { makeRecentDrawer, makeWeightedDrawer, wordUsefulness } from './sampling';
import { CHARACTERS, WORDS, MODULES } from '@/lib/content/data';
import type { LearningContent } from '@/lib/content/repository';
import { ExerciseType, Character, Word, Module } from '@/types';
import { QuestionFormat, hashAnswer, sealAnswer } from './answers';
import { QUESTION_DIFFICULTY, difficultyAt, isWiresKind, questionModel, type QuestionModel, type DifficultyLevel, type DifficultyProfile, type QuestionKind } from './difficulty';
import { createConnectionBoard, connectionEntries, shortConnectionWords, meaningConnectionWords } from './connection-generator';
import type { ConnectionBoard, ConnectionSettings } from './connections';
import { romajiVariants, splitKana } from './kana';
import { createWordSearch, searchableWords, wordSearchAnswer, WORD_SEARCH_WORDS, type WordSearchBoard } from './word-search';
import { SOUNDLESS_KANA } from '@/lib/content/regras';
import { AUDIO_READINGS, hasSingleAnswer, isRandomSequenceKind, joinRomaji, type KanaUnit } from './ambiguity';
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
  /** Sequência sorteada de kana: cada pedaço tem o próprio MP3 no acervo e eles tocam juntos (`playJapaneseSequence`). */
  audioParts?: string[];
  /** Alternativas (choice) ou peças do teclado virtual (tiles); vazio quando se digita. */
  options: string[];
  /** Montagem de kana: todos os kana que o módulo já liberou (as peças em `options` podem ser só uma amostra). Alimenta o teclado de kana. */
  keyboard?: string[];
  /** Respostas aceitas. O servidor é o único que as conhece. */
  accepted: string[];
  /** Resposta principal, mostrada como gabarito depois de responder. */
  correctAnswer: string;
  connections?: ConnectionBoard;
  wordSearch?: WordSearchBoard;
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
  audioParts?: string[];
  options: string[];
  /** Montagem de kana: kana liberados no módulo, para o teclado de kana (ver GeneratedQuestion). */
  keyboard?: string[];
  acceptedHashes?: string[];
  /** Só em digitação: a resposta principal embaralhada, revelada na tela depois de um erro (ver sealAnswer). */
  revealSealed?: string;
  connections?: ConnectionBoard;
  wordSearch?: WordSearchBoard;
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
    ...(q.audioParts ? { audioParts: q.audioParts } : {}),
    options: q.options,
    ...(q.keyboard ? { keyboard: q.keyboard } : {}),
    acceptedHashes: q.format === 'connections' ? undefined : q.accepted?.map((ans) => hashAnswer(ans, q.format)),
    ...(q.format === 'typed' && q.correctAnswer ? { revealSealed: sealAnswer(q.correctAnswer) } : {}),
    connections: q.connections,
    wordSearch: q.wordSearch,
  };
}

/** Competitive questions expose no offline answer verifier or reversible answer. */
export function toCompetitiveQuestion(q:GeneratedQuestion):ClientQuestion{
  return{id:q.id,kind:q.kind,difficulty:q.difficulty,format:q.format,prompt:q.prompt,promptSubtext:q.promptSubtext,type:q.type,options:[...q.options],...(q.keyboard?{keyboard:[...q.keyboard]}:{}),audioPrompt:q.audioPrompt,
    ...(q.wordSearch?{wordSearch:{size:q.wordSearch.size,cells:[...q.wordSearch.cells],words:q.wordSearch.words.map(word=>({...word}))}}:{}),
    ...(q.connections?{connections:{tiles:q.connections.tiles.map(tile=>({...tile})),requiredPairs:q.connections.requiredPairs,pairHashes:[]}}:{})};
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
  'char-connections',
  'char-wires',
];

const REVERSE_KINDS: QuestionKind[] = [
  'romaji-choice-char',
  'romaji-tiles-chars',
  'audio-choice-char',
  'char-connections',
  'char-wires',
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
  'word-connections',
  'word-wires',
  'word-meaning-wires',
  'meaning-word-wires',
  'word-search',
];

const ALL_KINDS: QuestionKind[] = [...new Set([...CHAR_KINDS, ...REVERSE_KINDS, ...WORD_KINDS, 'sequence-type-romaji' as const, 'audio-type-sequence' as const])];

const KINDS_BY_EXERCISE: Record<ExerciseType, QuestionKind[]> = {
  char_to_romaji: CHAR_KINDS,
  romaji_to_char: REVERSE_KINDS,
  word: WORD_KINDS,
  mixed: ALL_KINDS,
};

const isWordKind = (kind: QuestionKind) => WORD_KINDS.includes(kind);
/** Tabuleiros (conexões e fios) são mais pesados: aparecem com moderação. */
const isBoardKind = (kind: QuestionKind) => kind.includes('connections') || isWiresKind(kind) || kind === 'word-search';

/** Keep late-module keyboards usable without changing the smaller existing sets. */
function choiceOptions(options: string[], answer: string): string[] {
  const unique = [...new Set(options)];
  return unique.length <= 30 ? shuffleArray(unique) : shuffleArray([answer, ...shuffleArray(unique.filter(option => option !== answer)).slice(0, 19)]);
}

/**
 * Peças para teclado virtual de montagem: contém TODOS os caracteres do módulo
 * (sem dar dicas visuais do que sobra) e garante que repetições da resposta sejam formáveis.
 */
export function tilesFor(answer: string, allKana: string[]): string[] {
  const answerChars = splitKana(answer, allKana);
  const keys = allKana.length <= 30 ? [...allKana] : [...new Set([...answerChars, ...shuffleArray(allKana.filter(k => !answerChars.includes(k))).slice(0, 20)])];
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
  connectionSettings?: ConnectionSettings;
  /** Quantas palavras esconder no caça-palavras (4; 3 nos duelos). */
  wordSearchWords?: number;
  /** Tabuleiro de reserva, válido para este mesmo conteúdo. */
  wordSearchFallback?: ReturnType<typeof createWordSearch>;
  /** Peças do teclado que não viram pergunta de caractere (o っ). */
  extraKeys?: string[];
  /** Todos os kana que o aluno já aprendeu (as peças podem ser só os do módulo atual nas primeiras questões). Alimenta o teclado de kana. */
  learned?: string[];
}

function buildBase(kind: QuestionKind, id: string, source: Source, item: Character | Word, secondChar?: Character, thirdChar?: Character): GeneratedQuestion {
  const allKana = source.characters.map((c) => c.japanese_character);
  // っ fica no teclado de montagem mesmo sem virar pergunta, para não denunciar quais palavras o usam.
  const keyboard = [...allKana, ...(source.extraKeys ?? []).filter((key) => !allKana.includes(key))];
  const allRomaji = source.characters.map((c) => c.romaji);

  switch (kind) {
    case 'char-connections':
    case 'word-connections': {
      const entries = kind === 'word-connections' ? shortConnectionWords(source.words) : source.characters.filter((char) => /^[\u3041-\u3096]+$/.test(char.japanese_character)).map((char) => ({kana:char.japanese_character,romaji:char.romaji}));
      const priority = 'kana' in item ? item : {kana:item.japanese_character,romaji:item.romaji};
      return {id,kind,format:'connections',type:'char_to_romaji',prompt:'Conexões',
        promptSubtext:kind === 'word-connections' ? 'Encontre as palavras e suas leituras em romaji.' : 'Encontre os hiraganas e suas leituras em romaji.',options:[],
        ...createConnectionBoard(entries,source.connectionSettings,priority)};
    }
    case 'char-wires':
    case 'word-wires': {
      const entries = kind === 'word-wires' ? shortConnectionWords(source.words) : source.characters.filter((char) => /^[ぁ-ゖ]+$/.test(char.japanese_character)).map((char) => ({kana:char.japanese_character,romaji:char.romaji}));
      const priority = 'kana' in item ? item : {kana:item.japanese_character,romaji:item.romaji};
      // Sempre 4 pares e 8 peças, sem extras: quatro itens à esquerda, quatro à direita.
      return {id,kind,format:'connections',type:'char_to_romaji',prompt:'Fios',
        promptSubtext:kind === 'word-wires' ? 'Conecte cada palavra à sua leitura em romaji' : 'Conecte cada hiragana ao seu romaji',options:[],
        ...createConnectionBoard(entries,{requiredPairs:4,tileCount:8},priority)};
    }
    case 'word-meaning-wires':
    case 'meaning-word-wires': {
      // Palavra em japonês ↔ significado em português, nos dois sentidos (quem fica à esquerda muda).
      return {id,kind,format:'connections',type:'char_to_romaji',prompt:'Fios',
        promptSubtext:kind === 'word-meaning-wires' ? 'Conecte cada palavra ao seu significado' : 'Conecte cada significado à palavra em japonês',options:[],
        ...createConnectionBoard(meaningConnectionWords(source.words),{requiredPairs:4,tileCount:8},item as Word,'meaning')};
    }
    case 'word-search': {
      const entries = source.words.map(word => ({ kana: word.kana, romaji: word.romaji, meaning: word.meaning ?? '' })), letters = source.characters.map(char => char.japanese_character);
      const count = source.wordSearchWords ?? WORD_SEARCH_WORDS;
      const built = createWordSearch(entries, letters, 'kana' in item ? { kana: item.kana, romaji: item.romaji, meaning: item.meaning ?? '' } : undefined, 60, count) ?? createWordSearch(entries, letters, undefined, 250, count) ?? source.wordSearchFallback ?? null;
      if (!built) throw new Error('Conteúdo insuficiente para o caça-palavras.');
      const { solution, ...board } = built;
      const answer = wordSearchAnswer(solution);
      return {id,kind,format:'search',type:'char_to_romaji',prompt:'Caça-palavras',promptSubtext:'Encontre as palavras em japonês na grade',options:[],accepted:[answer],correctAnswer:answer,wordSearch:board};
    }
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
        options: choiceOptions(allRomaji, char.romaji),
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
        accepted: char.japanese_character === 'を' ? ['wo', 'o'] : char.japanese_character === 'ぢ' ? ['di', 'ji'] : char.japanese_character === 'づ' ? ['du', 'zu'] : romajiVariants(char.romaji),
        correctAnswer: char.romaji,
      };
    }
    case 'audio-choice-romaji': {
      const char = item as Character;
      const audioReading = ({ 'を':'o', 'ぢ':'ji', 'づ':'zu' } as Record<string, string>)[char.japanese_character] ?? char.romaji;
      return {
        id,
        kind,
        format: 'choice',
        type: 'char_to_romaji',
        prompt: char.japanese_character,
        promptSubtext: 'Ouça o áudio e selecione a leitura correspondente:',
        audioPrompt: char.japanese_character,
        options: choiceOptions([...allRomaji.filter(reading => !['wo', 'di', 'du'].includes(reading)), audioReading], audioReading),
        accepted: [audioReading],
        correctAnswer: audioReading,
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
        options: choiceOptions(allKana, char.japanese_character),
        accepted: [char.japanese_character],
        correctAnswer: char.japanese_character,
      };
    }
    case 'audio-choice-char': {
      const char = item as Character;
      // を and お sound alike; never offer both as alternatives to an audio-only prompt.
      const homophones: Record<string, string> = { 'を':'お', 'お':'を', 'じ':'ぢ', 'ぢ':'じ', 'ず':'づ', 'づ':'ず' };
      const options = allKana.filter(k => k !== homophones[char.japanese_character]);
      return {
        id,
        kind,
        format: 'choice',
        type: 'romaji_to_char',
        prompt: char.japanese_character,
        promptSubtext: 'Ouça o som e selecione o caractere correto:',
        audioPrompt: char.japanese_character,
        options: choiceOptions(options, char.japanese_character),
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
        prompt: joinRomaji([first, second, ...(thirdChar ? [thirdChar] : [])].map((c) => c.romaji)),
        promptSubtext: 'Toque nos hiraganas na ordem certa',
        options: tilesFor(answer, keyboard), keyboard: [...new Set(source.learned ?? keyboard)],
        accepted: [answer],
        correctAnswer: answer,
      };
    }
    case 'sequence-type-romaji':
    case 'audio-type-sequence': {
      const sequence = [item as Character, secondChar ?? item as Character, thirdChar ?? secondChar ?? item as Character];
      const kana = sequence.map((c) => c.japanese_character).join('');
      const answer = joinRomaji(sequence.map((c) => kind === 'audio-type-sequence' ? AUDIO_READINGS[c.japanese_character] ?? c.romaji : c.romaji));
      return { id, kind, format: 'typed', type: 'char_to_romaji', prompt: kana,
        promptSubtext: kind === 'audio-type-sequence' ? 'Ouça a sequência e digite o romaji, na ordem certa' : 'Digite a leitura completa desta sequência',
        audioPrompt: kind === 'audio-type-sequence' ? kana : undefined,
        ...(kind === 'audio-type-sequence' ? { audioParts: sequence.map((c) => c.japanese_character) } : {}),
        options: [], accepted: romajiVariants(answer), correctAnswer: answer };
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
        options: [], accepted: romajiVariants(word.romaji), correctAnswer: word.romaji };
    }
    case 'audio-tiles-word': {
      const word = item as Word;
      return { id, kind, format: 'tiles', type: 'romaji_to_char', prompt: word.kana,
        promptSubtext: 'Ouça a palavra e monte os hiraganas na ordem certa', audioPrompt: word.kana,
        options: tilesFor(word.kana, keyboard), keyboard: [...new Set(source.learned ?? keyboard)], accepted: [word.kana], correctAnswer: word.kana };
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
        options: [], accepted: romajiVariants(word.romaji), correctAnswer: word.romaji,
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
        options: tilesFor(word.kana, keyboard), keyboard: [...new Set(source.learned ?? keyboard)], accepted: [word.kana], correctAnswer: word.kana,
      };
    }
    case 'romaji-tiles-word': {
      const word = item as Word;
      return {
        id, kind, format: 'tiles', type: 'romaji_to_char', prompt: word.romaji,
        promptSubtext: 'Monte a palavra com os hiraganas',
        options: tilesFor(word.kana, keyboard), keyboard: [...new Set(source.learned ?? keyboard)], accepted: [word.kana], correctAnswer: word.kana,
      };
    }
    default:
      // Os tipos dos módulos de regra de leitura são montados em rules.ts.
      throw new Error(`Tipo de questão sem montagem geral: ${kind}`);
  }
}

function build(kind: QuestionKind, id: string, source: Source, item: Character | Word, secondChar?: Character, thirdChar?: Character): GeneratedQuestion {
  return { ...buildBase(kind, id, source, item, secondChar, thirdChar), difficulty: QUESTION_DIFFICULTY[kind] };
}

/** Monta uma questão de palavra já existente (leitura, significado, montagem, áudio) para os módulos de regra. */
export function buildQuestionFor(kind: QuestionKind, id: string, characters: Character[], words: Word[], word: Word): GeneratedQuestion {
  return build(kind, id, { characters, words }, word);
}

/** っ não tem leitura própria: fica fora das perguntas de caractere (as palavras com っ continuam valendo). */
export function readableCharacters(characters: Character[]): Character[] {
  return characters.filter((c) => !SOUNDLESS_KANA.has(c.japanese_character));
}

const toUnit = (c: Character): KanaUnit => ({ kana: c.japanese_character, romaji: c.romaji });

/**
 * Sequência sorteada (sem ser palavra) precisa ter resposta única: tokei e tokee soam iguais, então "とけい" não serve
 * para ouvir e digitar. Mantém o primeiro kana e sorteia de novo os seguintes (primeiro do mesmo grupo, depois de todos
 * os conhecidos) até achar uma sequência sem ambiguidade. Regras em `ambiguity.ts`.
 */
function singleAnswerChain(kind: QuestionKind, first: Character, second: Character | undefined, third: Character | undefined,
  redraw: () => Character, known: Character[]): { second?: Character; third?: Character } {
  if (!isRandomSequenceKind(kind) || !second) return { second, third };
  const knownUnits = known.map(toUnit);
  const ok = (s: Character, t?: Character) => {
    // Sem terceiro sorteado, as questões de digitar repetem o segundo (veja buildBase).
    const chain = kind === 'romaji-tiles-chars' ? [first, s, ...(t ? [t] : [])] : [first, s, t ?? s];
    return hasSingleAnswer(kind, chain.map(toUnit), knownUnits);
  };
  if (ok(second, third)) return { second, third };
  for (const draw of [redraw, () => pickOne(known)]) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const s = draw(), t = third ? draw() : undefined;
      if (ok(s, t)) return { second: s, third: t };
    }
  }
  return { second, third };
}

/** Sorteia itens sem repetir enquanto houver alternativa, reabastecendo quando acabar. */
function makeDrawer<T>(items: T[]) {
  let pool: T[] = [];
  return () => {
    if (pool.length === 0) pool = shuffleArray(items);
    return pool.pop() as T;
  };
}

/** Conteúdos em que 440 tentativas já provaram que o tabuleiro não cabe (ex.: poucas palavras compatíveis): não repete o esforço a cada rodada. */
const wordSearchImpossible = new Set<string>();
function patientWordSearch(words: { kana: string; romaji: string; meaning: string }[], letters: string[], count: number) {
  const key = `${count}|${words.map((word) => word.kana).join(',')}|${letters.length}`;
  if (wordSearchImpossible.has(key)) return null;
  const board = createWordSearch(words, letters, undefined, 400, count);
  if (!board) wordSearchImpossible.add(key);
  return board;
}

/** Menos palavras puras que isso e o treino do módulo passa a sortear qualquer palavra com a sílaba nova. */
const MIN_PURE_WORDS = 3;

export function generateExerciseQuestions(
  exerciseType: ExerciseType,
  count = 5,
  availableCharacters: Character[] = CHARACTERS,
  availableWords: Word[] = WORDS,
  options: { profile?: DifficultyProfile; currentModuleId?: string; modules?: Module[]; connections?: false | ConnectionSettings; /** Com `false`, não sorteia o caça-palavras (ex.: duelos). */ wordSearch?: boolean | { words: number }; /** Gera só este tipo (laboratório do admin). */ onlyKind?: QuestionKind } = {}
): GeneratedQuestion[] {
  if (count <= 0) return [];
  const extraKeys = availableCharacters.filter((c) => SOUNDLESS_KANA.has(c.japanese_character)).map((c) => c.japanese_character);
  availableCharacters = readableCharacters(availableCharacters);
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
    splitKana(w.kana, [...focusKanaSet, ...previousKanaSet]).some((k) => focusKanaSet.has(k))
  );
  const validWords = recentFinal ? availableWords : candidateWords.length > 0 ? candidateWords : availableWords;

  // Palavras puras (apenas caracteres do módulo ativo) e misturadas (módulo ativo + módulos anteriores)
  const pureWords = validWords.filter((w) =>
    splitKana(w.kana, [...focusKanaSet, ...previousKanaSet]).every((k) => focusKanaSet.has(k))
  );
  // Com poucas palavras puras (1–2), a parte inicial da rodada repetiria a mesma palavra; nesse caso usa todas as do módulo.
  const purePool = pureWords.length >= MIN_PURE_WORDS ? pureWords : validWords;
  const mixedWords = validWords.filter((w) =>
    splitKana(w.kana, [...focusKanaSet, ...previousKanaSet]).some((k) => previousKanaSet.has(k))
  );

  const connectionSettings = options.connections || undefined;
  const requiredPairs = Math.max(2, Math.min(8, Math.floor(connectionSettings?.requiredPairs ?? 4)));
  const shortWords = shortConnectionWords(validWords);
  const meaningWords = meaningConnectionWords(validWords);
  const connectionChars = availableCharacters.filter((char) => /^[\u3041-\u3096]+$/.test(char.japanese_character)).map((char) => ({kana:char.japanese_character,romaji:char.romaji}));
  const searchWords = searchableWords(validWords).map(word => ({ kana: word.kana, romaji: word.romaji, meaning: word.meaning }));
  const searchLetters = availableCharacters.map(char => char.japanese_character);
  const searchCount = typeof options.wordSearch === 'object' ? options.wordSearch.words : WORD_SEARCH_WORDS;
  // Um tabuleiro já montado prova que o conteúdo comporta o caça-palavras; serve também de reserva se o sorteio da questão falhar.
  const searchTrial = options.connections !== false && options.wordSearch !== false && (!options.onlyKind || options.onlyKind === 'word-search')
    // Se as 40 tentativas rápidas não montarem o tabuleiro (raro), tenta com mais calma antes de desistir do caça-palavras da rodada.
    ? (createWordSearch(searchWords, searchLetters, undefined, options.onlyKind ? 250 : 40, searchCount) ?? (options.onlyKind ? null : patientWordSearch(searchWords, searchLetters, searchCount))) : null;
  const kinds = (KINDS_BY_EXERCISE[exerciseType] ?? ALL_KINDS).filter((kind) => {
    if (options.onlyKind && kind !== options.onlyKind) return false;
    if (kind === 'char-connections') return options.connections !== false && connectionEntries(connectionChars).length >= requiredPairs;
    if (kind === 'word-connections') return options.connections !== false && connectionEntries(shortWords).length >= requiredPairs;
    if (kind === 'char-wires') return options.connections !== false && connectionEntries(connectionChars).length >= 4;
    if (kind === 'word-wires') return options.connections !== false && connectionEntries(shortWords).length >= 4;
    if (kind === 'word-meaning-wires' || kind === 'meaning-word-wires') return options.connections !== false && connectionEntries(meaningWords, 'meaning').length >= 4;
    if (kind === 'word-search') return !!searchTrial;
    return !isWordKind(kind) || validWords.length > 0;
  });
  if (!kinds.length) throw new Error('Este tipo de exercício não está disponível com o conteúdo deste assunto.');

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
    const format = (kind: QuestionKind) => kind.includes('connections') || isWiresKind(kind) ? 'connections' : kind === 'word-search' ? 'search' : kind.includes('tiles') ? 'tiles' : kind.includes('type') ? 'typed' : 'choice';
    const formats = [...new Set(kinds.map(format))];
    if (count >= formats.length) for (const missing of formats) {
      if (sequence.some((kind) => format(kind) === missing)) continue;
      const index = sequence.findIndex((kind) => sequence.filter((other) => format(other) === format(kind)).length > 1);
      sequence[index] = kinds.find((kind) => format(kind) === missing)!;
    }
  }

  // Word boards are occasional; character boards appear at most once per ten questions.
  const seenConnections: Record<string, number> = {};
  for (let i=0;i<sequence.length;i++) {
    const kind=sequence[i];
    if (!isBoardKind(kind)) continue;
    const limit=kind.startsWith('char-') ? Math.max(1,Math.ceil(count/10)) : 1;
    seenConnections[kind]=(seenConnections[kind]??0)+1;
    if (seenConnections[kind] > limit) {
      const alternatives=kinds.filter((other) => !isBoardKind(other) && QUESTION_DIFFICULTY[other]===QUESTION_DIFFICULTY[kind]);
      sequence[i]=pickOne(alternatives.length ? alternatives : kinds.filter((other) => !isBoardKind(other)));
    }
  }

  // GARANTIA DE COBERTURA POR MODELO: por mais que o sorteio varie, toda rodada com perguntas suficientes (como o desafio
  // final) traz pelo menos uma questão de CADA modelo disponível (escolha, digitação, peças, áudio, conexões, fios e
  // caça-palavras). Dentro de cada modelo as variações continuam sorteadas, sem obrigação de aparecerem todas. O modelo
  // ausente toma o lugar de uma repetição de um modelo que já aparece mais de uma vez, de preferência no mesmo nível.
  const models: QuestionModel[] = [...new Set(kinds.map(questionModel))];
  if (count >= models.length) {
    for (const missing of shuffleArray(models.filter((model) => !sequence.some((kind) => questionModel(kind) === model)))) {
      const tally = new Map<string, number>();
      for (const kind of sequence) tally.set(questionModel(kind), (tally.get(questionModel(kind)) ?? 0) + 1);
      const victims = sequence.map((kind, index) => ({ kind, index })).filter(({ kind }) => (tally.get(questionModel(kind)) ?? 0) > 1);
      if (!victims.length) break;
      const victim = victims.sort((x, y) => (tally.get(questionModel(y.kind)) ?? 0) - (tally.get(questionModel(x.kind)) ?? 0) || Math.random() - 0.5)[0];
      const level = QUESTION_DIFFICULTY[victim.kind];
      const candidates = kinds.filter((kind) => questionModel(kind) === missing);
      const nearest = Math.min(...candidates.map((kind) => Math.abs(QUESTION_DIFFICULTY[kind] - level)));
      sequence[victim.index] = pickOne(candidates.filter((kind) => Math.abs(QUESTION_DIFFICULTY[kind] - level) === nearest));
    }
    if (options.profile === 'progressive') sequence.sort((x, y) => QUESTION_DIFFICULTY[x] - QUESTION_DIFFICULTY[y]);
  }

  // Balanced runs also save connection hunting for later, without changing their
  // question count, format coverage, or the progressive difficulty ordering.
  if (options.profile !== 'progressive') {
    const lateStart = Math.floor(count * 0.6);
    const laterSlots = shuffleArray(sequence.map((kind,index) => ({kind,index}))
      .filter(({kind,index}) => index >= lateStart && !isBoardKind(kind))
      .map(({index}) => index));
    for (let i=0;i<lateStart;i++) {
      if (!isBoardKind(sequence[i])) continue;
      const later = laterSlots.pop();
      if (later === undefined) break;
      [sequence[i],sequence[later]] = [sequence[later],sequence[i]];
    }
  }

  // Drawers
  const nextFocusChar = makeDrawer(activeFocusChars);
  const nextAllChar = makeDrawer(availableCharacters);

  const nextPureWord = makeDrawer(purePool);
  const nextMixedWord = mixedWords.length > 0 ? makeDrawer(mixedWords) : makeDrawer(validWords);
  const nextShortWord = makeDrawer(shortWords);
  const nextMeaningWord = makeDrawer(meaningWords);

  const wordCount = sequence.filter(isWordKind).length;
  const charCount = sequence.length-wordCount;
  const nextRecentWord = recentFinal && validWords.length ? makeRecentDrawer(validWords, wordCount, targetModuleId, modules, wordUsefulness) : undefined;
  const nextUsefulWord = usefulWords && validWords.length ? makeWeightedDrawer(validWords, wordUsefulness) : undefined;
  const nextRecentChar = recentFinal ? makeRecentDrawer(availableCharacters, charCount, targetModuleId, modules) : undefined;
  const nextSequenceChar = recentFinal ? makeRecentDrawer(availableCharacters, Math.max(1,charCount*2), targetModuleId, modules) : undefined;

  // ~65% inicial focado exclusivamente no módulo ativo; ~35% final misturando com módulos anteriores
  const earlyCutoff = previousChars.length > 0 ? Math.floor(count * 0.65) : count;

  const drawnAll = sequence.map((kind, index) => {
    const isEarly = index < earlyCutoff;
    const isWord = isWordKind(kind);

    let item: Character | Word;
    let second: Character | undefined;
    let third: Character | undefined;

    if (kind === 'word-connections') {
      item = nextShortWord();
    } else if (kind === 'word-wires') {
      // O foco do tabuleiro segue a mesma priorização das demais palavras; sem palavra curta, usa uma qualquer.
      const candidate = recentFinal ? nextRecentWord!() : usefulWords ? nextUsefulWord!() : isEarly ? nextPureWord() : nextMixedWord();
      item = shortConnectionWords([candidate]).length ? candidate : nextShortWord();
    } else if (kind === 'word-search') {
      const candidate = recentFinal ? nextRecentWord!() : usefulWords ? nextUsefulWord!() : isEarly ? nextPureWord() : nextMixedWord();
      item = searchableWords([candidate]).length ? candidate : (searchableWords(validWords)[0] ?? candidate);
    } else if (kind === 'word-meaning-wires' || kind === 'meaning-word-wires') {
      const candidate = recentFinal ? nextRecentWord!() : usefulWords ? nextUsefulWord!() : isEarly ? nextPureWord() : nextMixedWord();
      item = meaningConnectionWords([candidate]).length ? candidate : nextMeaningWord();
    } else if (isWord) {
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
    return { item, second, third };
  });

  // GARANTIA DE NÃO REPETIÇÃO: duas questões seguidas nunca tratam do mesmo caractere/palavra (nem em formatos diferentes).
  // O item repetido troca de lugar com o de outra questão compatível (mesma natureza e mesmo formato de encadeamento), então
  // as cotas de sorteio (palavras recentes, úteis, etc.) e a ordem dos tipos/dificuldades não mudam. Só se aceita a repetição
  // quando o conteúdo não tem alternativa.
  // Cada formato só aceita itens que ele mesmo aceitaria sortear (tabuleiros de palavras exigem palavras curtas, com significado, etc.).
  const earlyWords = new Set<Word>(purePool), earlyChars = new Set<Character>(activeFocusChars);
  const accepts = (kind: QuestionKind, item: Character | Word, index: number) => {
    if (isWordKind(kind) !== ('kana' in item)) return false;
    // Na primeira parte da rodada, questões comuns só aceitam conteúdo do módulo ativo (os tabuleiros têm regras próprias).
    if (index < earlyCutoff && !recentFinal && !usefulWords && !isBoardKind(kind) && !(('kana' in item) ? earlyWords.has(item as Word) : earlyChars.has(item as Character))) return false;
    if (kind === 'word-connections' || kind === 'word-wires') return shortConnectionWords([item as Word]).length > 0;
    if (kind === 'word-meaning-wires' || kind === 'meaning-word-wires') return meaningConnectionWords([item as Word]).length > 0;
    if (kind === 'word-search') return searchableWords([item as Word]).length > 0;
    return true;
  };
  const swappable = (a: number, b: number) => (a < earlyCutoff) === (b < earlyCutoff)
    && accepts(sequence[a], drawnAll[b].item, a) && accepts(sequence[b], drawnAll[a].item, b);
  // Troca só o item principal; as letras extras das sequências ficam onde estão.
  const swapItems = (a: number, b: number) => { const keep = drawnAll[a].item; drawnAll[a] = { ...drawnAll[a], item: drawnAll[b].item }; drawnAll[b] = { ...drawnAll[b], item: keep }; };
  const clashes = (index: number) => (index > 0 && drawnAll[index].item.id === drawnAll[index - 1].item.id) || (index < drawnAll.length - 1 && drawnAll[index].item.id === drawnAll[index + 1].item.id);
  for (let i = 1; i < drawnAll.length; i++) {
    let fixed = false;
    // Quem se move é a questão repetida ou a anterior (uma delas pode ser um tabuleiro, que não troca de item).
    for (const mover of [i, i - 1]) {
      for (const j of shuffleArray(drawnAll.map((_, index) => index).filter((index) => index !== i && index !== i - 1))) {
        if (drawnAll[i].item.id !== drawnAll[i - 1].item.id) { fixed = true; break; }
        if (!swappable(mover, j)) continue;
        swapItems(mover, j);
        if (!clashes(mover) && !clashes(j)) { fixed = true; break; }
        swapItems(mover, j);
      }
      if (fixed) break;
    }
  }

  // Resposta única nas sequências sorteadas (depois das trocas, que podem mudar o primeiro kana).
  drawnAll.forEach((drawn, index) => {
    const redraw = recentFinal ? nextSequenceChar! : index < earlyCutoff ? nextFocusChar : nextAllChar;
    drawnAll[index] = { ...drawn, ...singleAnswerChain(sequence[index], drawn.item as Character, drawn.second, drawn.third, redraw, availableCharacters) };
  });

  // Kana liberados para o teclado: tudo que o aluno já viu, mesmo quando as peças da grade são só as do módulo atual.
  const learned = [...new Set([...availableCharacters.map(c => c.japanese_character), ...extraKeys])];

  return sequence.map((kind, index) => {
    const isEarly = index < earlyCutoff;
    const { item, second, third } = drawnAll[index];

    let questionSource: Source = isEarly && !recentFinal && !usefulWords
      ? { characters: activeFocusChars, words: purePool, learned }
      : { characters: availableCharacters, words: validWords, extraKeys, learned };

    if (isBoardKind(kind)) questionSource = {characters:availableCharacters,words:validWords,connectionSettings,wordSearchWords:searchCount,wordSearchFallback:searchTrial,extraKeys};

    return build(kind, `q_${index}_${kind}_${item.id}`, questionSource, item, second, third);
  });
}

/** Desafio por sobrevivência (3 erros): só múltipla escolha com caracteres, priorizando o módulo ativo */
export function generateSingleChallengeQuestion(
  lastCharacterId?: string,
  availableCharacters: Character[] = CHARACTERS,
  options: { currentModuleId?: string } = {}
): GeneratedQuestion {
  availableCharacters = readableCharacters(availableCharacters);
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
  availableCharacters = readableCharacters(availableCharacters);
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
    splitKana(w.kana, availableCharacters.map(c => c.japanese_character)).some((k) => focusKanaSet.has(k))
  );
  const validWords = moduleWords.length > 0 ? moduleWords : availableWords;

  const source: Source = { characters: availableCharacters, words: validWords };
  for (let attempt = 0; attempt < 10; attempt++) {
    const kind = pickOne(ALL_KINDS);
    if (kind === 'word-connections' && (Math.random() > 0.25 || connectionEntries(shortConnectionWords(validWords)).length < 4)) continue;
    if (kind === 'word-wires' && (Math.random() > 0.3 || connectionEntries(shortConnectionWords(validWords)).length < 4)) continue;
    if (kind === 'word-search') continue; // muito longo para o ritmo do Modo Tempo
    if ((kind === 'word-meaning-wires' || kind === 'meaning-word-wires') && (Math.random() > 0.3 || connectionEntries(meaningConnectionWords(validWords), 'meaning').length < 4)) continue;
    if ((kind === 'char-connections' || kind === 'char-wires') && connectionEntries(availableCharacters.filter((c) => /^[\u3041-\u3096]+$/.test(c.japanese_character)).map((c) => ({kana:c.japanese_character,romaji:c.romaji}))).length < 4) continue;
    if (isWordKind(kind) && validWords.length === 0) continue;

    const item = kind === 'word-meaning-wires' || kind === 'meaning-word-wires' ? pickOne(meaningConnectionWords(validWords)) : kind === 'word-connections' || kind === 'word-wires' ? pickOne(shortConnectionWords(validWords)) : isWordKind(kind) ? pickOne(validWords) : pickOne(activeFocusChars);
    const drawnSecond = ['romaji-tiles-chars', 'sequence-type-romaji', 'audio-type-sequence'].includes(kind) ? pickOne(availableCharacters) : undefined;
    const drawnThird = ['sequence-type-romaji', 'audio-type-sequence'].includes(kind) ? pickOne(availableCharacters) : undefined;
    const { second, third } = singleAnswerChain(kind, item as Character, drawnSecond, drawnThird, () => pickOne(availableCharacters), availableCharacters);
    const id = `t_${Date.now()}_${Math.floor(Math.random() * 1e6)}_${kind}_${item.id}`;
    if (id !== lastId) return build(kind, id, source, item, second, third);
  }
  return build('char-choice-romaji', `t_${Date.now()}_fallback`, source, activeFocusChars[0]);
}
