import { Stage, Module, Character, Exercise, StageChallenge, Word } from '@/types';

const INITIAL_STAGES: Stage[] = [
  {
    id: 'hiragana',
    slug: 'hiragana',
    title: 'Etapa 1 — Hiragana',
    description: 'O primeiro e mais fundamental sistema silábico japonês. Utilizado para palavras nativas, partículas e conjugações.',
    order_index: 1,
    is_available: true,
  },
  {
    id: 'katakana',
    slug: 'katakana',
    title: 'Etapa 2 — Katakana',
    description: 'Silabário utilizado primordialmente para palavras de origem estrangeira, nomes científicos e ênfase.',
    order_index: 2,
    is_available: false,
  },
  {
    id: 'vocabulario',
    slug: 'vocabulario',
    title: 'Etapa 3 — Vocabulário Básico',
    description: 'Palavras essenciais do cotidiano: saudações, números, cores, objetos e verbos elementares.',
    order_index: 3,
    is_available: false,
  },
  {
    id: 'gramatica',
    slug: 'gramatica',
    title: 'Etapa 4 — Gramática',
    description: 'Construção estrutural de frases, partículas fundamentais (wa, ga, o, ni, de) e tempos verbais.',
    order_index: 4,
    is_available: false,
  },
  {
    id: 'kanji',
    slug: 'kanji',
    title: 'Etapa 5 — Kanji',
    description: 'Ideogramas de origem chinesa. Radicais básicos e os primeiros caracteres essenciais do JLPT N5.',
    order_index: 5,
    is_available: false,
  },
];

const INITIAL_MODULES: Module[] = [
  {
    id: 'hiragana-vogais',
    stage_id: 'hiragana',
    slug: 'vogais',
    title: 'Módulo 1: Vogais (a, i, u, e, o)',
    description: 'As cinco vogais fundamentais que formam a base de quase todos os sons da língua japonesa.',
    order_index: 1,
    is_available: true,
  },
  {
    id: 'hiragana-linha-k',
    stage_id: 'hiragana',
    slug: 'linha-k',
    title: 'Módulo 2: Linha K (ka, ki, ku, ke, ko)',
    description: 'Consoante K combinada com as 5 vogais fundamentais.',
    order_index: 2,
    is_available: true,
  },
  {
    id: 'hiragana-linha-s',
    stage_id: 'hiragana',
    slug: 'linha-s',
    title: 'Módulo 3: Linha S (sa, shi, su, se, so)',
    description: 'Consoante S com o som especial "shi".',
    order_index: 3,
    is_available: false,
  },
  {
    id: 'hiragana-linha-t',
    stage_id: 'hiragana',
    slug: 'linha-t',
    title: 'Módulo 4: Linha T (ta, chi, tsu, te, to)',
    description: 'Consoante T com os sons especiais "chi" e "tsu".',
    order_index: 4,
    is_available: false,
  },
  {
    id: 'hiragana-linha-n',
    stage_id: 'hiragana',
    slug: 'linha-n',
    title: 'Módulo 5: Linha N (na, ni, nu, ne, no)',
    description: 'Consoante nasal N combinada com as vogais.',
    order_index: 5,
    is_available: false,
  },
  {
    id: 'hiragana-linha-h',
    stage_id: 'hiragana',
    slug: 'linha-h',
    title: 'Módulo 6: Linha H (ha, hi, fu, he, ho)',
    description: 'Consoante aspirada H com o som suave "fu".',
    order_index: 6,
    is_available: false,
  },
  {
    id: 'hiragana-linha-m',
    stage_id: 'hiragana',
    slug: 'linha-m',
    title: 'Módulo 7: Linha M (ma, mi, mu, me, mo)',
    description: 'Sons bilabiais suaves com M.',
    order_index: 7,
    is_available: false,
  },
  {
    id: 'hiragana-linha-y',
    stage_id: 'hiragana',
    slug: 'linha-y',
    title: 'Módulo 8: Linha Y (ya, yu, yo)',
    description: 'Semivogais combinadas com a, u, o.',
    order_index: 8,
    is_available: false,
  },
  {
    id: 'hiragana-linha-r',
    stage_id: 'hiragana',
    slug: 'linha-r',
    title: 'Módulo 9: Linha R (ra, ri, ru, re, ro)',
    description: 'Líquida alveolar suave japonesa (semelhante ao "r" brando em "caro").',
    order_index: 9,
    is_available: false,
  },
  {
    id: 'hiragana-linha-w-n',
    stage_id: 'hiragana',
    slug: 'linha-w-n',
    title: 'Módulo 10: Linha W e ん (wa, o/wo, n)',
    description: 'Semivogais finais e a única consoante isolada "n".',
    order_index: 10,
    is_available: false,
  },
  {
    id: 'hiragana-dakuten',
    stage_id: 'hiragana',
    slug: 'dakuten',
    title: 'Módulo 11: Dakuten e Handakuten',
    description: 'Modificadores sonoros (g, z, d, b, p).',
    order_index: 11,
    is_available: false,
  },
  {
    id: 'hiragana-combinacoes',
    stage_id: 'hiragana',
    slug: 'combinacoes',
    title: 'Módulo 12: Combinações (Yōon)',
    description: 'Sons contraídos como kya, shu, cho.',
    order_index: 12,
    is_available: false,
  },
];

const INITIAL_CHARACTERS: Character[] = [
  {
    id: 'hiragana-a',
    stroke_count: 3,
    module_id: 'hiragana-vogais',
    japanese_character: 'あ',
    romaji: 'a',
    pronunciation: 'Pronúncia clara e aberta como o "a" em "pai" ou "casa". Nunca anasalado.',
    mnemonic: 'Uma letra "a" estilizada com um corte horizontal suave.',
    order_index: 1,
  },
  {
    id: 'hiragana-i',
    stroke_count: 2,
    module_id: 'hiragana-vogais',
    japanese_character: 'い',
    romaji: 'i',
    pronunciation: 'Pronúncia frontal e nítida como o "i" em "vida" ou "ilha". Curto e direto.',
    mnemonic: 'Dois traços paralelos verticais, lembrando duas agulhas ou dois remos lado a lado.',
    order_index: 2,
  },
  {
    id: 'hiragana-u',
    stroke_count: 2,
    module_id: 'hiragana-vogais',
    japanese_character: 'う',
    romaji: 'u',
    pronunciation: 'Pronúncia comprimida sem arredondar os lábios excessivamente (diferente do "u" português, lábios relaxados).',
    mnemonic: 'Uma pessoa curvada para frente sentindo um impacto e exclamando "uh!".',
    order_index: 3,
  },
  {
    id: 'hiragana-e',
    stroke_count: 2,
    module_id: 'hiragana-vogais',
    japanese_character: 'え',
    romaji: 'e',
    pronunciation: 'Pronúncia média e limpa como o "e" em "café" ou "pé".',
    mnemonic: 'Um atleta correndo com os braços erguidos em direção à linha de chegada.',
    order_index: 4,
  },
  {
    id: 'hiragana-o',
    stroke_count: 3,
    module_id: 'hiragana-vogais',
    japanese_character: 'お',
    romaji: 'o',
    pronunciation: 'Pronúncia média e arredondada como o "o" em "porta" ou "olho".',
    mnemonic: 'Um golfinho saltando graciosamente sobre uma bola no ar.',
    order_index: 5,
  },
  {
    id: 'hiragana-ka',
    stroke_count: 3,
    module_id: 'hiragana-linha-k',
    japanese_character: 'か',
    romaji: 'ka',
    pronunciation: 'Pronúncia clara do "k" aspirado suave com a vogal "a", como em "casa" ou "carro".',
    mnemonic: 'Um homem usando força com uma picareta cortando uma pedra ("ka-pow!").',
    order_index: 1,
  },
  {
    id: 'hiragana-ki',
    stroke_count: 4,
    module_id: 'hiragana-linha-k',
    japanese_character: 'き',
    romaji: 'ki',
    pronunciation: 'Pronúncia nítida do "k" com a vogal "i", como em "quilo" ou "quiabo".',
    mnemonic: 'Uma chave dourada antiga (key) com dois dentes transversais.',
    order_index: 2,
  },
  {
    id: 'hiragana-ku',
    stroke_count: 1,
    module_id: 'hiragana-linha-k',
    japanese_character: 'く',
    romaji: 'ku',
    pronunciation: 'Pronúncia curta do "k" com a vogal "u" relaxada, como em "cuca" ou "cupim".',
    mnemonic: 'O bico pontudo de um pássaro cuco gritando "ku!".',
    order_index: 3,
  },
  {
    id: 'hiragana-ke',
    stroke_count: 3,
    module_id: 'hiragana-linha-k',
    japanese_character: 'け',
    romaji: 'ke',
    pronunciation: 'Pronúncia limpa do "k" com a vogal "e", como em "quero" ou "queda".',
    mnemonic: 'Um guerreiro em postura firme segurando uma espada de bambu (kendo).',
    order_index: 4,
  },
  {
    id: 'hiragana-ko',
    stroke_count: 2,
    module_id: 'hiragana-linha-k',
    japanese_character: 'こ',
    romaji: 'ko',
    pronunciation: 'Pronúncia arredondada do "k" com a vogal "o", como em "copo" ou "coisa".',
    mnemonic: 'Dois peixes carpa (koi) nadando em círculos paralelos.',
    order_index: 5,
  },

];

const INITIAL_WORDS: Word[] = [
  { id: 'word-ai', module_id: 'hiragana-vogais', kana: 'あい', romaji: 'ai', meaning: 'amor', aliases: ['o amor', 'amar'] },
  { id: 'word-ie', module_id: 'hiragana-vogais', kana: 'いえ', romaji: 'ie', meaning: 'casa', aliases: ['lar', 'a casa'] },
  { id: 'word-ue', module_id: 'hiragana-vogais', kana: 'うえ', romaji: 'ue', meaning: 'em cima', aliases: ['cima', 'acima', 'sobre'] },
  { id: 'word-ao', module_id: 'hiragana-vogais', kana: 'あお', romaji: 'ao', meaning: 'azul', aliases: ['o azul'] },
  { id: 'word-oi', module_id: 'hiragana-vogais', kana: 'おい', romaji: 'oi', meaning: 'sobrinho', aliases: ['o sobrinho'] },
  { id: 'word-ii', module_id: 'hiragana-vogais', kana: 'いい', romaji: 'ii', meaning: 'bom', aliases: ['boa', 'bem', 'legal'] },
  { id: 'word-au', module_id: 'hiragana-vogais', kana: 'あう', romaji: 'au', meaning: 'encontrar', aliases: ['encontro', 'se encontrar', 'conhecer', 'ver'] },
  { id: 'word-uo', module_id: 'hiragana-vogais', kana: 'うお', romaji: 'uo', meaning: 'peixe', aliases: ['o peixe'] },
  { id: 'word-k-kao', module_id: 'hiragana-linha-k', kana: 'かお', romaji: 'kao', meaning: 'rosto', aliases: ['face', 'o rosto'] },
  { id: 'word-k-eki', module_id: 'hiragana-linha-k', kana: 'えき', romaji: 'eki', meaning: 'estação', aliases: ['estação de trem', 'a estação'] },
  { id: 'word-k-aki', module_id: 'hiragana-linha-k', kana: 'あき', romaji: 'aki', meaning: 'outono', aliases: ['o outono'] },
  { id: 'word-k-ike', module_id: 'hiragana-linha-k', kana: 'いけ', romaji: 'ike', meaning: 'lago', aliases: ['lagoa', 'o lago'] },
  { id: 'word-k-koe', module_id: 'hiragana-linha-k', kana: 'こえ', romaji: 'koe', meaning: 'voz', aliases: ['a voz'] },
  { id: 'word-k-akai', module_id: 'hiragana-linha-k', kana: 'あかい', romaji: 'akai', meaning: 'vermelho', aliases: ['vermelha', 'cor vermelha'] },
  { id: 'word-k-kioku', module_id: 'hiragana-linha-k', kana: 'きおく', romaji: 'kioku', meaning: 'memória', aliases: ['lembrança', 'recordação'] },
  { id: 'word-k-keiko', module_id: 'hiragana-linha-k', kana: 'けいこ', romaji: 'keiko', meaning: 'treino', aliases: ['prática', 'ensaio'] },
  { id: 'word-k-kikai', module_id: 'hiragana-linha-k', kana: 'きかい', romaji: 'kikai', meaning: 'oportunidade', aliases: ['máquina', 'ocasião'] },
  { id: 'word-k-ookii', module_id: 'hiragana-linha-k', kana: 'おおきい', romaji: 'ookii', meaning: 'grande', aliases: ['enorme'] },

];

const INITIAL_EXERCISES: Exercise[] = [
  {
    id: 'ex-hiragana-vowels-romaji-to-char',
    module_id: 'hiragana-vogais',
    slug: 'identificacao-hiragana',
    title: 'Reconhecimento de Caracteres',
    description: 'Veja o Romaji e selecione o caractere Hiragana correspondente no menor tempo possível.',
    exercise_type: 'romaji_to_char',
    question_count: 8,
    order_index: 1,
    is_available: true,
  },
  {
    id: 'ex-hiragana-vowels-char-to-romaji',
    module_id: 'hiragana-vogais',
    slug: 'identificacao-romaji',
    title: 'Leitura em Romaji',
    description: 'Veja o caractere Hiragana e identifique a representação correta em Romaji com máxima precisão e agilidade.',
    exercise_type: 'char_to_romaji',
    question_count: 8,
    order_index: 2,
    is_available: true,
  },
  {
    id: 'ex-hiragana-vowels-mixed',
    module_id: 'hiragana-vogais',
    slug: 'exercicio-misto',
    title: 'Desafio Misto de Vogais',
    description: 'Perguntas alternadas nos dois sentidos (Hiragana ↔ Romaji). Teste sua flexibilidade cognitiva instantânea.',
    exercise_type: 'mixed',
    question_count: 12,
    order_index: 3,
    is_available: true,
  },
  {
    id: 'ex-hiragana-vowels-words',
    module_id: 'hiragana-vogais',
    slug: 'palavras-vogais',
    title: 'Palavras com Vogais',
    description: 'Leia palavras formadas só com as cinco vogais e escolha a leitura correta em Romaji.',
    exercise_type: 'word',
    question_count: 10,
    order_index: 4,
    is_available: true,
  },
  {
    id: 'ex-hiragana-k-char-romaji',
    module_id: 'hiragana-linha-k',
    slug: 'leitura-linha-k',
    title: 'Leitura em Romaji (Linha K)',
    description: 'Veja o caractere Hiragana da Linha K e identifique a representação correta em Romaji com máxima agilidade.',
    exercise_type: 'char_to_romaji',
    question_count: 10,
    order_index: 1,
    is_available: true,
  },
  {
    id: 'ex-hiragana-k-romaji-char',
    module_id: 'hiragana-linha-k',
    slug: 'identificacao-linha-k',
    title: 'Reconhecimento de Caracteres (Linha K)',
    description: 'Veja o Romaji da Linha K e selecione o caractere Hiragana correspondente no menor tempo possível.',
    exercise_type: 'romaji_to_char',
    question_count: 10,
    order_index: 2,
    is_available: true,
  },
  {
    id: 'ex-hiragana-k-words',
    module_id: 'hiragana-linha-k',
    slug: 'palavras-linha-k',
    title: 'Palavras com Linha K e Vogais',
    description: 'Leia palavras formadas com caracteres da Linha K e Vogais e escolha a leitura correta em Romaji.',
    exercise_type: 'word',
    question_count: 14,
    order_index: 3,
    is_available: true,
  },
  {
    id: 'ex-hiragana-k-mixed',
    module_id: 'hiragana-linha-k',
    slug: 'desafio-misto-linha-k',
    title: 'Desafio Misto da Linha K',
    description: 'Perguntas alternadas nos dois sentidos (Hiragana ↔ Romaji) e palavras com a Linha K.',
    exercise_type: 'mixed',
    question_count: 16,
    order_index: 4,
    is_available: true,
  },

];

const INITIAL_STAGE_CHALLENGES: StageChallenge[] = [
  {
    id: 'challenge-hiragana',
    stage_id: 'hiragana',
    slug: 'desafio-geral-hiragana',
    title: 'Desafio Geral — Hiragana',
    description: 'Responda o máximo de perguntas consecutivas que conseguir antes de cometer 3 erros. A cada módulo novo liberado, novos caracteres entram no sorteio.',
    max_errors: 3,
    is_available: true,
  },
  {
    id: 'challenge-vogais-tempo',
    stage_id: 'hiragana',
    slug: 'modo-tempo-vogais',
    title: 'Modo Tempo — Vogais',
    description: 'Responda o máximo que conseguir em 60 segundos, com todos os tipos de exercício. O primeiro erro encerra a partida.',
    max_errors: 1,
    time_limit_ms: 60000,
    is_available: true,
  },
  {
    id: 'challenge-linha-k-tempo',
    stage_id: 'hiragana',
    slug: 'modo-tempo-linha-k',
    title: 'Modo Tempo — Linha K',
    description: 'Responda o máximo que conseguir em 60 segundos com conteúdos da Linha K e Vogais.',
    max_errors: 1,
    time_limit_ms: 60000,
    is_available: true,
  },

];


// ==============================================================================
// GLOBAL MUTABLE CONTENT STORE (Persists across dev hot-reloads)
// ==============================================================================
interface ContentStore {
  stages: Stage[];
  modules: Module[];
  characters: Character[];
  words: Word[];
  exercises: Exercise[];
  challenges: StageChallenge[];
}

const g = globalThis as unknown as { __nihongoContentStore?: ContentStore };
if (!g.__nihongoContentStore) {
  g.__nihongoContentStore = {
    stages: [...INITIAL_STAGES],
    modules: [...INITIAL_MODULES],
    characters: [...INITIAL_CHARACTERS],
    words: [...INITIAL_WORDS],
    exercises: [...INITIAL_EXERCISES],
    challenges: [...INITIAL_STAGE_CHALLENGES],
  };
} else {
  for (const m of INITIAL_MODULES) {
    const idx = g.__nihongoContentStore.modules.findIndex((x) => x.id === m.id);
    if (idx >= 0) {
      g.__nihongoContentStore.modules[idx] = { ...g.__nihongoContentStore.modules[idx], ...m };
    } else {
      g.__nihongoContentStore.modules.push(m);
    }
  }
  for (const c of INITIAL_CHARACTERS) {
    const idx = g.__nihongoContentStore.characters.findIndex((x) => x.id === c.id);
    if (idx >= 0) {
      g.__nihongoContentStore.characters[idx] = { ...g.__nihongoContentStore.characters[idx], ...c };
    } else {
      g.__nihongoContentStore.characters.push(c);
    }
  }
  for (const w of INITIAL_WORDS) {
    const idx = g.__nihongoContentStore.words.findIndex((x) => x.id === w.id);
    if (idx >= 0) {
      g.__nihongoContentStore.words[idx] = { ...g.__nihongoContentStore.words[idx], ...w };
    } else {
      g.__nihongoContentStore.words.push(w);
    }
  }
  for (const e of INITIAL_EXERCISES) {
    const idx = g.__nihongoContentStore.exercises.findIndex((x) => x.id === e.id);
    if (idx >= 0) {
      g.__nihongoContentStore.exercises[idx] = { ...g.__nihongoContentStore.exercises[idx], ...e };
    } else {
      g.__nihongoContentStore.exercises.push(e);
    }
  }
  for (const ch of INITIAL_STAGE_CHALLENGES) {
    const idx = g.__nihongoContentStore.challenges.findIndex((x) => x.id === ch.id);
    if (idx >= 0) {
      g.__nihongoContentStore.challenges[idx] = { ...g.__nihongoContentStore.challenges[idx], ...ch };
    } else {
      g.__nihongoContentStore.challenges.push(ch);
    }
  }
}

export const STAGES: Stage[] = g.__nihongoContentStore.stages;
export const MODULES: Module[] = g.__nihongoContentStore.modules;
export const CHARACTERS: Character[] = g.__nihongoContentStore.characters;
export const WORDS: Word[] = g.__nihongoContentStore.words;
export const EXERCISES: Exercise[] = g.__nihongoContentStore.exercises;
export const STAGE_CHALLENGES: StageChallenge[] = g.__nihongoContentStore.challenges;

// ==============================================================================
// CRUD HELPERS (Used by Admin Panel)
// ==============================================================================

export function createModule(data: Omit<Module, 'id'>): Module {
  const newModule: Module = {
    ...data,
    id: `${data.stage_id}-${data.slug}`,
  };
  MODULES.push(newModule);
  return newModule;
}

export function updateModule(id: string, updates: Partial<Module>): Module | null {
  const index = MODULES.findIndex((m) => m.id === id);
  if (index === -1) return null;
  MODULES[index] = { ...MODULES[index], ...updates };
  return MODULES[index];
}

export function deleteModule(id: string): boolean {
  const index = MODULES.findIndex((m) => m.id === id);
  if (index === -1) return false;
  MODULES.splice(index, 1);
  return true;
}

export function createCharacter(data: Omit<Character, 'id'>): Character {
  const newChar: Character = {
    ...data,
    id: `${data.module_id}-${data.romaji}`,
  };
  CHARACTERS.push(newChar);
  return newChar;
}

export function updateCharacter(id: string, updates: Partial<Character>): Character | null {
  const index = CHARACTERS.findIndex((c) => c.id === id);
  if (index === -1) return null;
  CHARACTERS[index] = { ...CHARACTERS[index], ...updates };
  return CHARACTERS[index];
}

export function deleteCharacter(id: string): boolean {
  const index = CHARACTERS.findIndex((c) => c.id === id);
  if (index === -1) return false;
  CHARACTERS.splice(index, 1);
  return true;
}

export function createWord(data: Omit<Word, 'id'>): Word {
  const newWord: Word = {
    ...data,
    id: `word-${data.romaji}-${Date.now()}`,
  };
  WORDS.push(newWord);
  return newWord;
}

export function updateWord(id: string, updates: Partial<Word>): Word | null {
  const index = WORDS.findIndex((w) => w.id === id);
  if (index === -1) return null;
  WORDS[index] = { ...WORDS[index], ...updates };
  return WORDS[index];
}

export function deleteWord(id: string): boolean {
  const index = WORDS.findIndex((w) => w.id === id);
  if (index === -1) return false;
  WORDS.splice(index, 1);
  return true;
}

export function updateExercise(id: string, updates: Partial<Exercise>): Exercise | null {
  const index = EXERCISES.findIndex((e) => e.id === id);
  if (index === -1) return null;
  EXERCISES[index] = { ...EXERCISES[index], ...updates };
  return EXERCISES[index];
}
