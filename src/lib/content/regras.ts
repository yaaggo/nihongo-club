import type { Character, Exercise, Module, Word } from '@/types';
import type { JourneyStep } from '@/lib/journey/steps';

/**
 * Módulos de regra de leitura: Vogais longas, Partículas は・へ・を e っ pequeno.
 * Não ensinam caracteres novos (exceto o っ, que tem caligrafia); ensinam como ler o que já se conhece.
 * Por isso a jornada é curta (4 ou 5 etapas), abre com uma Lição explicativa e não tem Velocidade nem Modo Tempo.
 * Regra de conteúdo: cada módulo só usa kana ensinado até ele, como os demais.
 */
export type RuleId = 'vogais-longas' | 'particulas' | 'sokuon';

export interface LessonExample { kana: string; romaji: string; meaning: string }
export interface LessonCheck { question: string; prompt?: string; audio?: string; options: string[]; answer: string; explanation: string }
export interface LessonSlide {
  title: string;
  text: string;
  examples?: LessonExample[];
  /** Pares que só mudam por um detalhe (o centro destes módulos). */
  pairs?: [LessonExample, LessonExample][];
  /** Tabela simples de grafia → leitura. */
  table?: { label: string; value: string; note?: string }[];
  check?: LessonCheck;
}
export interface RuleConcept { title: string; symbol: string; heading: string; explanation: string; why: string; topics: string[] }
/** Par mínimo: as duas grafias só diferem pelo detalhe ensinado no módulo. */
export interface MinimalPair { a: LessonExample; b: LessonExample }
/** Lacuna: frase ou palavra com ＿ no lugar de um kana. */
export interface GapItem { id: string; prompt: string; hint: string; options: string[]; answer: string }
export interface SentenceItem { id: string; japanese: string; romaji: string; translation: string; chunks: string[] }
/** Trecho com leitura enganosa (は lido wa, へ lido e) contra uma leitura literal errada. */
export interface ReadingItem { id: string; kana: string; reading: string; wrong: string[]; meaning: string }

export interface RuleDefinition {
  id: RuleId;
  module: Module;
  symbol: string;
  glyphs: string[];
  concept: RuleConcept;
  slides: LessonSlide[];
  characters: Character[];
  words: Word[];
  pairs: MinimalPair[];
  beats: { kana: string; beats: number; romaji: string }[];
  gaps: GapItem[];
  sentences: SentenceItem[];
  readings: ReadingItem[];
  spellings: { romaji: string; answer: string; wrong: string[] }[];
  exercises: Exercise[];
  steps: Omit<JourneyStep, 'coords' | 'number'>[];
  rewards: Record<string, number>;
}

export const RULE_COMPLETION_RP = 8;
export const RULE_BUDGET = 40;

type Vocab = [text: string, meaning: string];
const OBJ: Vocab = ['を', 'marca o objeto da ação'];
const SUBJ: Vocab = ['が', 'marca o sujeito'];
const TOPIC: Vocab = ['は', 'marca o tópico'];
const POLITE: Vocab = ['です', 'forma educada'];
const ex = (kana: string, romaji: string, meaning: string): LessonExample => ({ kana, romaji, meaning });

function word(moduleId: string, slug: string, kana: string, romaji: string, meaning: string, aliases: string[], kanji: string | null,
  [japanese, exampleRomaji, translation, vocabulary, tip]: [string, string, string, Vocab[], string]): Word {
  return { id: `word-${moduleId.replace('hiragana-', '')}-${slug}`, module_id: moduleId, kana, romaji, meaning, aliases: [meaning, ...aliases], kanji,
    example: { japanese, romaji: exampleRomaji, translation, vocabulary: vocabulary.map(([text, m]) => ({ text, meaning: m })), tip } };
}

function exercise(moduleId: string, slug: string, title: string, description: string, count: number, order: number): Exercise {
  return { id: `ex-${moduleId}-${slug}`, module_id: moduleId, slug, title, description, exercise_type: 'mixed', question_count: count, order_index: order, is_available: true };
}

/* ───────────────────────────── Vogais longas ───────────────────────────── */
const VL = 'hiragana-vogais-longas';
const VOGAIS_LONGAS: RuleDefinition = {
  id: 'vogais-longas', symbol: 'ああ', glyphs: ['ああ', 'いい', 'うう', 'えい', 'おう'],
  module: { id: VL, stage_id: 'hiragana', slug: 'vogais-longas', title: 'Vogais longas', description: 'Vogais que duram o dobro e mudam o sentido da palavra.', order_index: 11, is_available: true },
  concept: {
    title: 'Vogais longas', symbol: 'ああ', heading: 'O que é uma vogal longa?',
    explanation: 'Em japonês, algumas vogais duram o dobro do tempo. Na escrita, isso aparece como uma vogal extra: おかあさん tem um あ a mais, e por isso o "a" se estende.',
    why: 'A duração muda a palavra: いえ (ie) é casa, mas いいえ (iie) é não. Ouvir e escrever a vogal longa evita trocar uma palavra pela outra.',
    topics: ['Reconhecer as seis formas de vogal longa', 'Ouvir a diferença entre vogal curta e longa', 'Ler e escrever palavras do dia a dia'],
  },
  slides: [
    {
      title: 'Cada vogal é uma batida', text: 'O japonês tem um ritmo regular: cada kana dura uma batida. Uma vogal longa ocupa duas batidas. Por isso おかあさん tem cinco batidas: o-ka-a-sa-n.',
      examples: [ex('おかあさん', 'okaasan', 'mãe'), ex('とけい', 'tokei', 'relógio')],
      check: { question: 'Quantas batidas tem おかあさん?', prompt: 'おかあさん', audio: 'おかあさん', options: ['3', '4', '5', '6'], answer: '5', explanation: 'お・か・あ・さ・ん: cinco kana, cinco batidas.' },
    },
    {
      title: 'A, I e U: repita a vogal', text: 'Para alongar a, i ou u, escreva a mesma vogal de novo. O romaji do app também repete a letra.',
      table: [{ label: 'あ + あ', value: 'aa', note: 'おかあさん (mãe)' }, { label: 'い + い', value: 'ii', note: 'おにいさん (irmão mais velho)' }, { label: 'う + う', value: 'uu', note: 'ゆうき (coragem)' }],
      examples: [ex('おにいさん', 'oniisan', 'irmão mais velho'), ex('いいえ', 'iie', 'não')],
      check: { question: 'Qual palavra tem o "i" longo?', options: ['いえ', 'いいえ'], answer: 'いいえ', explanation: 'いいえ repete o い: i-i-e, três batidas. いえ (casa) tem duas.' },
    },
    {
      title: 'E e O: um caso especial', text: 'O "e" longo costuma ser escrito com い (えい), e o "o" longo com う (おう). Na fala, せんせい soa "sensee" e おとうさん soa "otoosan". O romaji do app segue a escrita: sensei, otousan.',
      table: [{ label: 'え + い', value: 'ei', note: 'せんせい, とけい' }, { label: 'お + う', value: 'ou', note: 'おとうさん, こうこう' }, { label: 'お + お', value: 'oo', note: 'só em poucas palavras: おおきい, とおり' }],
      examples: [ex('おとうさん', 'otousan', 'pai'), ex('とおり', 'toori', 'rua, avenida')],
      check: { question: 'Como se escreve o "o" longo de おとうさん?', options: ['お + う', 'お + お', 'お + あ'], answer: 'お + う', explanation: 'O "o" longo quase sempre é お + う. お + お só aparece em algumas palavras, como おおきい.' },
    },
    {
      title: 'Curta ou longa? Ouça a diferença', text: 'Estas palavras só mudam pela duração da vogal. Toque em cada uma e compare.',
      pairs: [[ex('いえ', 'ie', 'casa'), ex('いいえ', 'iie', 'não')], [ex('とり', 'tori', 'pássaro'), ex('とおり', 'toori', 'rua')], [ex('ここ', 'koko', 'aqui'), ex('こうこう', 'koukou', 'ensino médio')]],
      check: { question: 'Ouça e escolha a palavra que você escutou.', audio: 'とおり', options: ['とり', 'とおり'], answer: 'とおり', explanation: 'とおり (toori) tem o "o" esticado: três batidas.' },
    },
    {
      title: 'A família', text: 'As palavras mais úteis com vogal longa são as da família. Repare no padrão: お + pessoa + さん.',
      examples: [ex('おかあさん', 'okaasan', 'mãe'), ex('おとうさん', 'otousan', 'pai'), ex('おにいさん', 'oniisan', 'irmão mais velho'), ex('おねえさん', 'oneesan', 'irmã mais velha')],
      check: { question: 'Complete: おね＿さん (irmã mais velha)', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'え', explanation: 'おねえさん é uma das poucas palavras em que o "e" longo se escreve com え.' },
    },
  ],
  characters: [],
  words: [
    word(VL, 'okaasan', 'おかあさん', 'okaasan', 'mãe', ['sua mãe'], 'お母さん', ['おかあさんは やさしいです。', 'Okaasan wa yasashii desu.', 'A mãe é gentil.', [['おかあさん', 'mãe'], TOPIC, ['やさしい', 'gentil'], POLITE], 'おかあさん é usada para chamar a própria mãe ou falar da mãe de alguém; ao falar da sua para outros, diz-se はは.']),
    word(VL, 'otousan', 'おとうさん', 'otousan', 'pai', ['seu pai'], 'お父さん', ['おとうさんは せんせいです。', 'Otousan wa sensei desu.', 'O pai é professor.', [['おとうさん', 'pai'], TOPIC, ['せんせい', 'professor'], POLITE], 'O "o" longo se escreve お + う: と + う soa "too".']),
    word(VL, 'oniisan', 'おにいさん', 'oniisan', 'irmão mais velho', ['irmão'], 'お兄さん', ['おにいさんは たかいです。', 'Oniisan wa takai desu.', 'O irmão mais velho é alto.', [['おにいさん', 'irmão mais velho'], TOPIC, ['たかい', 'alto'], POLITE], 'O "i" longo repete o い: に + い.']),
    word(VL, 'oneesan', 'おねえさん', 'oneesan', 'irmã mais velha', ['irmã'], 'お姉さん', ['おねえさんと はなします。', 'Oneesan to hanashimasu.', 'Converso com a irmã mais velha.', [['おねえさん', 'irmã mais velha'], ['と', 'indica com quem'], ['はなします', 'converso']], 'おねえさん é uma das poucas palavras com o "e" longo escrito com え.']),
    word(VL, 'iie', 'いいえ', 'iie', 'não', [], null, ['いいえ、ちがいます。', 'Iie, chigaimasu.', 'Não, não é isso.', [['いいえ', 'não'], ['ちがいます', 'está errado']], 'Compare: いえ (ie) é casa; いいえ (iie), com o "i" longo, é não.']),
    word(VL, 'toori', 'とおり', 'toori', 'rua', ['avenida'], '通り', ['とおりを あるきます。', 'Toori o arukimasu.', 'Caminho pela rua.', [['とおり', 'rua'], OBJ, ['あるきます', 'caminho']], 'とおり é uma das palavras em que o "o" longo se escreve お + お.']),
    word(VL, 'koukou', 'こうこう', 'koukou', 'ensino médio', ['colégio'], '高校', ['いもうとは こうこうせいです。', 'Imouto wa koukousei desu.', 'Minha irmã mais nova está no ensino médio.', [['いもうと', 'irmã mais nova'], TOPIC, ['こうこうせい', 'estudante do ensino médio'], POLITE], 'こうこう tem dois "o" longos: こう + こう. Compare com ここ (aqui).']),
    word(VL, 'tokei', 'とけい', 'tokei', 'relógio', [], '時計', ['とけいを みます。', 'Tokei o mimasu.', 'Olho o relógio.', [['とけい', 'relógio'], OBJ, ['みます', 'olho']], 'けい se escreve com い, mas na fala soa "kee".']),
  ],
  pairs: [
    { a: ex('いえ', 'ie', 'casa'), b: ex('いいえ', 'iie', 'não') },
    { a: ex('とり', 'tori', 'pássaro'), b: ex('とおり', 'toori', 'rua') },
    { a: ex('ここ', 'koko', 'aqui'), b: ex('こうこう', 'koukou', 'ensino médio') },
    { a: ex('ゆき', 'yuki', 'neve'), b: ex('ゆうき', 'yuuki', 'coragem') },
    { a: ex('え', 'e', 'desenho'), b: ex('ええ', 'ee', 'sim (informal)') },
  ],
  beats: [
    { kana: 'おかあさん', beats: 5, romaji: 'okaasan' }, { kana: 'おとうさん', beats: 5, romaji: 'otousan' }, { kana: 'おにいさん', beats: 5, romaji: 'oniisan' },
    { kana: 'いいえ', beats: 3, romaji: 'iie' }, { kana: 'いえ', beats: 2, romaji: 'ie' }, { kana: 'とおり', beats: 3, romaji: 'toori' }, { kana: 'とり', beats: 2, romaji: 'tori' },
    { kana: 'こうこう', beats: 4, romaji: 'koukou' }, { kana: 'とけい', beats: 3, romaji: 'tokei' }, { kana: 'せんせい', beats: 4, romaji: 'sensei' }, { kana: 'ゆうめい', beats: 4, romaji: 'yuumei' },
  ],
  gaps: [
    { id: 'okaasan', prompt: 'おか＿さん', hint: 'okaasan · mãe', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'あ' },
    { id: 'otousan', prompt: 'おと＿さん', hint: 'otousan · pai', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'う' },
    { id: 'oniisan', prompt: 'おに＿さん', hint: 'oniisan · irmão mais velho', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'い' },
    { id: 'oneesan', prompt: 'おね＿さん', hint: 'oneesan · irmã mais velha', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'え' },
    { id: 'iie', prompt: 'い＿え', hint: 'iie · não', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'い' },
    { id: 'toori', prompt: 'と＿り', hint: 'toori · rua', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'お' },
    { id: 'tokei', prompt: 'とけ＿', hint: 'tokei · relógio', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'い' },
    { id: 'sensei', prompt: 'せんせ＿', hint: 'sensei · professor', options: ['あ', 'い', 'う', 'え', 'お'], answer: 'い' },
  ],
  sentences: [],
  readings: [],
  spellings: [
    { romaji: 'okaasan', answer: 'おかあさん', wrong: ['おかさん', 'おかああさん'] },
    { romaji: 'iie', answer: 'いいえ', wrong: ['いえ', 'いええ'] },
    { romaji: 'toori', answer: 'とおり', wrong: ['とり', 'とうり'] },
    { romaji: 'koukou', answer: 'こうこう', wrong: ['ここ', 'こおこお'] },
    { romaji: 'otousan', answer: 'おとうさん', wrong: ['おとさん', 'おとおさん'] },
    { romaji: 'tokei', answer: 'とけい', wrong: ['とけ', 'とけえ'] },
  ],
  exercises: [
    exercise(VL, 'ouvir', 'Ouvir a diferença', 'Distinga vogais curtas e longas pelo som e conte as batidas.', 10, 1),
    exercise(VL, 'desafio-final', 'Desafio final', '16 questões progressivas com vogais longas.', 16, 2),
  ],
  steps: [
    { key: 'learn', title: 'Lição', description: 'Entenda o que é uma vogal longa e como escrevê-la.' },
    { key: 'ouvir', title: 'Ouvir a diferença', description: 'Distinga vogal curta e longa pelo som.', exerciseId: `ex-${VL}-ouvir` },
    { key: 'words', title: 'Palavras', description: 'Aprenda as palavras da família e outras com vogal longa.' },
    { key: 'summit', title: 'Desafio final', description: '16 questões progressivas.', exerciseId: `ex-${VL}-desafio-final` },
  ],
  rewards: { learn: 4, ouvir: 8, words: 8, summit: 12 },
};

/* ───────────────────────────── Partículas ───────────────────────────── */
const PT = 'hiragana-particulas';
const sentence = (id: string, japanese: string, romaji: string, translation: string, chunks: string[]): SentenceItem => ({ id, japanese, romaji, translation, chunks });
const PARTICULAS: RuleDefinition = {
  id: 'particulas', symbol: 'は', glyphs: ['は', 'へ', 'を'],
  module: { id: PT, stage_id: 'hiragana', slug: 'particulas', title: 'Partículas は, へ, を', description: 'Três kana que mudam de leitura quando ligam as palavras da frase.', order_index: 12, is_available: true },
  concept: {
    title: 'Partículas', symbol: 'は', heading: 'O que são partículas?',
    explanation: 'Partículas são pequenas palavras que vêm depois de outra e mostram o papel dela na frase: o tema, a direção, o objeto. Três delas usam kana que você já conhece, mas com outra leitura.',
    why: 'Sem saber disso, はな (hana) e わたしは (watashi wa) parecem ter o mesmo は. Reconhecer a partícula é o primeiro passo para ler frases.',
    topics: ['Ler は como wa, へ como e e を como o', 'Encontrar a partícula dentro da frase', 'Completar e montar frases curtas'],
  },
  slides: [
    {
      title: 'は lido como "wa"', text: 'Quando marca o tema da frase, は se lê wa. Nas outras palavras, continua ha.',
      pairs: [[ex('はな', 'hana', 'flor'), ex('わたしは', 'watashi wa', 'eu (tema)')]],
      examples: [ex('ねこは かわいい。', 'neko wa kawaii', 'O gato é fofo.'), ex('そらは あおい。', 'sora wa aoi', 'O céu é azul.')],
      check: { question: 'Como se lê o は de わたしは?', prompt: 'わたしは', options: ['ha', 'wa'], answer: 'wa', explanation: 'Depois de わたし, は é a partícula de tema: lê-se wa.' },
    },
    {
      title: 'へ lido como "e"', text: 'Quando indica direção ("para", "a"), へ se lê e. Em palavras como へや (quarto), continua he.',
      pairs: [[ex('へや', 'heya', 'quarto'), ex('えきへ', 'eki e', 'para a estação')]],
      examples: [ex('えきへ いきます。', 'eki e ikimasu', 'Vou à estação.'), ex('うちへ かえります。', 'uchi e kaerimasu', 'Volto para casa.')],
      check: { question: 'Como se lê o へ de にほんへ?', prompt: 'にほんへ', options: ['he', 'e'], answer: 'e', explanation: 'にほんへ = "para o Japão". A partícula de direção へ se lê e.' },
    },
    {
      title: 'を lido como "o"', text: 'を marca o objeto da ação (o que se lê, o que se vê). Ela soa igual a お, mas quase só aparece como partícula.',
      examples: [ex('ほんを よみます。', 'hon o yomimasu', 'Leio um livro.'), ex('ねこを みます。', 'neko o mimasu', 'Vejo o gato.')],
      check: { question: 'Qual partícula completa: ほん＿ よみます (leio um livro)?', options: ['は', 'へ', 'を'], answer: 'を', explanation: 'ほん é o que se lê, o objeto da ação: por isso を.' },
    },
    {
      title: 'Juntando as três', text: 'Uma frase pode ter mais de uma partícula. Repare no espaço depois de cada uma: ele ajuda a ver onde termina cada parte.',
      examples: [ex('わたしは にほんへ いきます。', 'watashi wa nihon e ikimasu', 'Eu vou ao Japão.'), ex('わたしは ほんを かいます。', 'watashi wa hon o kaimasu', 'Eu compro um livro.')],
      check: { question: 'Escolha a grafia certa de "eu vou à estação".', options: ['わたしは えきへ いきます。', 'わたしわ えきえ いきます。'], answer: 'わたしは えきへ いきます。', explanation: 'A leitura muda, mas a escrita continua は e へ.' },
    },
    {
      title: 'こんにちは', text: 'O cumprimento こんにちは nasceu de uma frase com a partícula は. Por isso termina com は e se lê konnichiwa.',
      examples: [ex('こんにちは', 'konnichiwa', 'olá, boa tarde'), ex('ははは いえに います。', 'haha wa ie ni imasu', 'A mãe está em casa.')],
      check: { question: 'Em ははは, quais は se leem "ha"?', prompt: 'ははは', options: ['Os dois primeiros', 'Só o último', 'Todos'], answer: 'Os dois primeiros', explanation: 'はは (haha) é mãe; o último は é a partícula de tema: haha wa.' },
    },
  ],
  characters: [],
  words: [
    word(PT, 'konnichiwa', 'こんにちは', 'konnichiwa', 'olá', ['oi', 'boa tarde', 'bom dia'], null, ['せんせい、こんにちは。', 'Sensei, konnichiwa.', 'Olá, professor.', [['せんせい', 'professor'], ['こんにちは', 'olá']], 'O は final é a antiga partícula de tema: por isso se lê wa.']),
  ],
  pairs: [],
  beats: [],
  gaps: [
    { id: 'hon-o', prompt: 'ほん＿ よみます。', hint: 'Leio um livro.', options: ['は', 'へ', 'を'], answer: 'を' },
    { id: 'eki-e', prompt: 'えき＿ いきます。', hint: 'Vou à estação.', options: ['は', 'へ', 'を'], answer: 'へ' },
    { id: 'neko-wa', prompt: 'ねこ＿ かわいい。', hint: 'O gato é fofo.', options: ['は', 'へ', 'を'], answer: 'は' },
    { id: 'te-o', prompt: 'て＿ あらいます。', hint: 'Lavo as mãos.', options: ['は', 'へ', 'を'], answer: 'を' },
    { id: 'uchi-e', prompt: 'うち＿ かえります。', hint: 'Volto para casa.', options: ['は', 'へ', 'を'], answer: 'へ' },
    { id: 'sora-wa', prompt: 'そら＿ あおい。', hint: 'O céu é azul.', options: ['は', 'へ', 'を'], answer: 'は' },
    { id: 'neko-o', prompt: 'ねこ＿ みます。', hint: 'Vejo o gato.', options: ['は', 'へ', 'を'], answer: 'を' },
    { id: 'watashi-wa', prompt: 'わたし＿ にほんへ いきます。', hint: 'Eu vou ao Japão.', options: ['は', 'へ', 'を'], answer: 'は' },
    { id: 'yama-e', prompt: 'せんせいは やま＿ いきます。', hint: 'O professor vai à montanha.', options: ['は', 'へ', 'を'], answer: 'へ' },
  ],
  sentences: [
    sentence('nihon', 'わたしは にほんへ いきます。', 'Watashi wa Nihon e ikimasu.', 'Eu vou ao Japão.', ['わたし', 'は', 'にほん', 'へ', 'いきます']),
    sentence('haha', 'ははは いえに います。', 'Haha wa ie ni imasu.', 'A mãe está em casa.', ['はは', 'は', 'いえ', 'に', 'います']),
    sentence('neko-kawaii', 'ねこは かわいい。', 'Neko wa kawaii.', 'O gato é fofo.', ['ねこ', 'は', 'かわいい']),
    sentence('eki', 'えきへ いきます。', 'Eki e ikimasu.', 'Vou à estação.', ['えき', 'へ', 'いきます']),
    sentence('uchi', 'うちへ かえります。', 'Uchi e kaerimasu.', 'Volto para casa.', ['うち', 'へ', 'かえります']),
    sentence('hon', 'ほんを よみます。', 'Hon o yomimasu.', 'Leio um livro.', ['ほん', 'を', 'よみます']),
    sentence('neko-mimasu', 'ねこを みます。', 'Neko o mimasu.', 'Vejo o gato.', ['ねこ', 'を', 'みます']),
    sentence('kaimasu', 'わたしは ほんを かいます。', 'Watashi wa hon o kaimasu.', 'Eu compro um livro.', ['わたし', 'は', 'ほん', 'を', 'かいます']),
  ],
  readings: [
    { id: 'watashi-wa', kana: 'わたしは', reading: 'watashi wa', wrong: ['watashi ha'], meaning: 'eu (tema)' },
    { id: 'neko-wa', kana: 'ねこは', reading: 'neko wa', wrong: ['neko ha'], meaning: 'o gato (tema)' },
    { id: 'haha-wa', kana: 'ははは', reading: 'haha wa', wrong: ['haha ha', 'wawa wa'], meaning: 'a mãe (tema)' },
    { id: 'eki-e', kana: 'えきへ', reading: 'eki e', wrong: ['eki he'], meaning: 'para a estação' },
    { id: 'uchi-e', kana: 'うちへ', reading: 'uchi e', wrong: ['uchi he'], meaning: 'para casa' },
    { id: 'hana', kana: 'はな', reading: 'hana', wrong: ['wana'], meaning: 'flor' },
    { id: 'heya', kana: 'へや', reading: 'heya', wrong: ['eya'], meaning: 'quarto' },
    { id: 'hai', kana: 'はい', reading: 'hai', wrong: ['wai'], meaning: 'sim' },
    { id: 'konnichiwa', kana: 'こんにちは', reading: 'konnichiwa', wrong: ['konnichiha'], meaning: 'olá' },
  ],
  spellings: [
    { romaji: 'watashi wa', answer: 'わたしは', wrong: ['わたしわ'] },
    { romaji: 'eki e', answer: 'えきへ', wrong: ['えきえ'] },
    { romaji: 'hon o', answer: 'ほんを', wrong: ['ほんお'] },
    { romaji: 'konnichiwa', answer: 'こんにちは', wrong: ['こんにちわ'] },
    { romaji: 'neko o', answer: 'ねこを', wrong: ['ねこお'] },
  ],
  exercises: [
    exercise(PT, 'reconhecer', 'Reconhecer', 'Encontre as partículas e escolha a leitura certa.', 10, 1),
    exercise(PT, 'completar', 'Completar frases', 'Complete e monte frases com は, へ e を.', 10, 2),
    exercise(PT, 'desafio-final', 'Desafio final', '16 questões progressivas com partículas.', 16, 3),
  ],
  steps: [
    { key: 'learn', title: 'Lição', description: 'Entenda por que は, へ e を mudam de leitura.' },
    { key: 'reconhecer', title: 'Reconhecer', description: 'Escolha a leitura certa de cada partícula.', exerciseId: `ex-${PT}-reconhecer` },
    { key: 'completar', title: 'Completar frases', description: 'Complete e monte frases curtas.', exerciseId: `ex-${PT}-completar` },
    { key: 'summit', title: 'Desafio final', description: '16 questões progressivas.', exerciseId: `ex-${PT}-desafio-final` },
  ],
  rewards: { learn: 4, reconhecer: 8, completar: 8, summit: 12 },
};

/* ───────────────────────────── っ pequeno ───────────────────────────── */
const SK = 'hiragana-sokuon';
const SOKUON: RuleDefinition = {
  id: 'sokuon', symbol: 'っ', glyphs: ['っ'],
  module: { id: SK, stage_id: 'hiragana', slug: 'tsu-pequeno', title: 'っ pequeno', description: 'Uma pausa curta que dobra a consoante seguinte.', order_index: 18, is_available: true },
  concept: {
    title: 'っ pequeno', symbol: 'っ', heading: 'O que é o っ pequeno?',
    explanation: 'O っ é um つ escrito menor. Ele não tem som próprio: marca uma pausa curta, de uma batida, antes da consoante seguinte. きって se lê ki-t-te.',
    why: 'A pausa muda a palavra: きて (kite) é "venha", mas きって (kitte) é selo. Palavras muito usadas, como がっこう (escola), dependem dele.',
    topics: ['Diferenciar つ e っ pela escrita', 'Ouvir a pausa e contar as batidas', 'Ler e escrever palavras com consoante dobrada'],
  },
  slides: [
    {
      title: 'Pequeno e sem som', text: 'O っ é menor que つ e fica embaixo, à esquerda da casa. つ se lê tsu; っ não se lê: é uma pausa.',
      table: [{ label: 'つ', value: 'tsu', note: 'つき (tsuki) · lua' }, { label: 'っ', value: 'pausa', note: 'きって (kitte) · selo' }],
      check: { question: 'Qual destas palavras tem uma pausa?', options: ['つき', 'きって'], answer: 'きって', explanation: 'Em きって o っ é pequeno: marca a pausa antes do て.' },
    },
    {
      title: 'A pausa dobra a consoante', text: 'No romaji, a pausa aparece como a consoante seguinte repetida: きって = kitte, がっこう = gakkou, ざっし = zasshi.',
      examples: [ex('がっこう', 'gakkou', 'escola'), ex('ざっし', 'zasshi', 'revista')],
      check: { question: 'Como se escreve きっぷ em romaji?', prompt: 'きっぷ', options: ['kipu', 'kippu', 'kitsupu'], answer: 'kippu', explanation: 'A pausa dobra o p que vem depois: ki-p-pu.' },
    },
    {
      title: 'Ouça a diferença', text: 'Estas palavras só mudam pela pausa. Toque em cada uma e compare.',
      pairs: [[ex('きて', 'kite', 'venha'), ex('きって', 'kitte', 'selo')], [ex('おと', 'oto', 'som'), ex('おっと', 'otto', 'marido')], [ex('かこ', 'kako', 'passado'), ex('かっこ', 'kakko', 'parênteses')]],
      check: { question: 'Ouça e escolha a palavra que você escutou.', audio: 'おっと', options: ['おと', 'おっと'], answer: 'おっと', explanation: 'おっと (otto) tem a pausa antes do と: três batidas.' },
    },
    {
      title: 'A pausa conta uma batida', text: 'Mesmo sem som, っ ocupa uma batida inteira. きって tem três batidas: ki-t-te. きて tem duas.',
      examples: [ex('みっつ', 'mittsu', 'três (objetos)'), ex('よっつ', 'yottsu', 'quatro (objetos)')],
      check: { question: 'Quantas batidas tem がっこう?', prompt: 'がっこう', audio: 'がっこう', options: ['3', '4', '5'], answer: '4', explanation: 'が・っ・こ・う: quatro batidas, contando a pausa e a vogal longa.' },
    },
    {
      title: 'Onde ela aparece', text: 'O っ vem antes de k, s, t e p. Não começa palavra e só aparece no fim em exclamações, como あっ! (ah!).',
      examples: [ex('いっぱい', 'ippai', 'cheio, muito'), ex('まっすぐ', 'massugu', 'reto, em frente')],
      check: { question: 'Em qual posição está a pausa de まっすぐ?', prompt: 'まっすぐ', options: ['Antes do す', 'Antes do ぐ', 'No início'], answer: 'Antes do す', explanation: 'まっすぐ = ma-s-su-gu: a pausa dobra o s.' },
    },
  ],
  characters: [
    { id: 'hiragana-sokuon-tsu', module_id: SK, japanese_character: 'っ', romaji: 'pausa', stroke_count: 1, order_index: 1,
      pronunciation: 'Não tem som próprio: é uma pausa de uma batida antes da consoante seguinte.',
      mnemonic: 'É o つ em tamanho menor, escrito embaixo e à esquerda da casa.' },
  ],
  words: [
    word(SK, 'kitte', 'きって', 'kitte', 'selo', [], '切手', ['きってを かいます。', 'Kitte o kaimasu.', 'Compro selos.', [['きって', 'selo'], OBJ, ['かいます', 'compro']], 'Compare: きて (kite) é "venha".']),
    word(SK, 'gakkou', 'がっこう', 'gakkou', 'escola', ['colégio'], '学校', ['がっこうへ いきます。', 'Gakkou e ikimasu.', 'Vou à escola.', [['がっこう', 'escola'], ['へ', 'indica a direção'], ['いきます', 'vou']], 'がっこう tem uma pausa e uma vogal longa: ga-k-ko-u.']),
    word(SK, 'zasshi', 'ざっし', 'zasshi', 'revista', [], '雑誌', ['ざっしを よみます。', 'Zasshi o yomimasu.', 'Leio uma revista.', [['ざっし', 'revista'], OBJ, ['よみます', 'leio']], 'A pausa dobra o s: za-s-shi.']),
    word(SK, 'kippu', 'きっぷ', 'kippu', 'bilhete', ['passagem', 'ingresso'], '切符', ['えきで きっぷを かいます。', 'Eki de kippu o kaimasu.', 'Compro o bilhete na estação.', [['えき', 'estação'], ['で', 'indica o local'], ['きっぷ', 'bilhete'], OBJ, ['かいます', 'compro']], 'きっぷ é o bilhete de trem ou de ônibus.']),
    word(SK, 'otto', 'おっと', 'otto', 'marido', [], '夫', ['おっとは せんせいです。', 'Otto wa sensei desu.', 'Meu marido é professor.', [['おっと', 'marido'], TOPIC, ['せんせい', 'professor'], POLITE], 'Compare: おと (oto) é som.']),
    word(SK, 'mittsu', 'みっつ', 'mittsu', 'três', ['três objetos'], '三つ', ['りんごを みっつ ください。', 'Ringo o mittsu kudasai.', 'Três maçãs, por favor.', [['りんご', 'maçã'], OBJ, ['みっつ', 'três'], ['ください', 'por favor, me dê']], 'Continua a contagem: ひとつ, ふたつ, みっつ.']),
    word(SK, 'yottsu', 'よっつ', 'yottsu', 'quatro', ['quatro objetos'], '四つ', ['いすが よっつ あります。', 'Isu ga yottsu arimasu.', 'Há quatro cadeiras.', [['いす', 'cadeira'], SUBJ, ['よっつ', 'quatro'], ['あります', 'há']], 'Antes de つ, a pausa vira t no romaji: yo-t-tsu.']),
    word(SK, 'ippai', 'いっぱい', 'ippai', 'cheio', ['muito', 'lotado'], null, ['おなかが いっぱいです。', 'Onaka ga ippai desu.', 'Estou satisfeito.', [['おなか', 'barriga'], SUBJ, ['いっぱい', 'cheia'], POLITE], 'Literalmente "a barriga está cheia".']),
    word(SK, 'massugu', 'まっすぐ', 'massugu', 'reto', ['em frente', 'direto'], null, ['まっすぐ いきます。', 'Massugu ikimasu.', 'Vou reto.', [['まっすぐ', 'reto'], ['いきます', 'vou']], 'まっすぐ é muito usado para pedir e dar direções.']),
    word(SK, 'zutto', 'ずっと', 'zutto', 'o tempo todo', ['sempre', 'muito mais'], null, ['ずっと あめです。', 'Zutto ame desu.', 'Chove o tempo todo.', [['ずっと', 'o tempo todo'], ['あめ', 'chuva'], POLITE], 'ずっと indica algo que continua por muito tempo.']),
  ],
  pairs: [
    { a: ex('きて', 'kite', 'venha'), b: ex('きって', 'kitte', 'selo') },
    { a: ex('おと', 'oto', 'som'), b: ex('おっと', 'otto', 'marido') },
    { a: ex('かこ', 'kako', 'passado'), b: ex('かっこ', 'kakko', 'parênteses') },
    { a: ex('さか', 'saka', 'ladeira'), b: ex('さっか', 'sakka', 'escritor') },
  ],
  beats: [
    { kana: 'きって', beats: 3, romaji: 'kitte' }, { kana: 'きて', beats: 2, romaji: 'kite' }, { kana: 'がっこう', beats: 4, romaji: 'gakkou' },
    { kana: 'いっぱい', beats: 4, romaji: 'ippai' }, { kana: 'まっすぐ', beats: 4, romaji: 'massugu' }, { kana: 'ずっと', beats: 3, romaji: 'zutto' },
    { kana: 'おっと', beats: 3, romaji: 'otto' }, { kana: 'おと', beats: 2, romaji: 'oto' }, { kana: 'みっつ', beats: 3, romaji: 'mittsu' },
  ],
  gaps: [],
  sentences: [],
  readings: [],
  spellings: [
    { romaji: 'kitte', answer: 'きって', wrong: ['きつて', 'きて'] },
    { romaji: 'gakkou', answer: 'がっこう', wrong: ['がつこう', 'がこう'] },
    { romaji: 'zasshi', answer: 'ざっし', wrong: ['ざつし', 'ざし'] },
    { romaji: 'kippu', answer: 'きっぷ', wrong: ['きつぷ', 'きぷ'] },
    { romaji: 'otto', answer: 'おっと', wrong: ['おつと', 'おと'] },
    { romaji: 'ippai', answer: 'いっぱい', wrong: ['いつぱい', 'いぱい'] },
    { romaji: 'mittsu', answer: 'みっつ', wrong: ['みつつ', 'みつ'] },
  ],
  exercises: [
    exercise(SK, 'ouvir', 'Ouvir a pausa', 'Distinga palavras com e sem っ pelo som e conte as batidas.', 10, 1),
    exercise(SK, 'desafio-final', 'Desafio final', '16 questões progressivas com っ pequeno.', 16, 2),
  ],
  steps: [
    { key: 'learn', title: 'Lição', description: 'Entenda o que é o っ pequeno e como lê-lo.' },
    { key: 'writing', title: 'Caligrafia', description: 'Pratique o tamanho e a posição do っ.' },
    { key: 'ouvir', title: 'Ouvir a pausa', description: 'Distinga palavras com e sem pausa pelo som.', exerciseId: `ex-${SK}-ouvir` },
    { key: 'words', title: 'Palavras', description: 'Aprenda palavras do dia a dia com っ.' },
    { key: 'summit', title: 'Desafio final', description: '16 questões progressivas.', exerciseId: `ex-${SK}-desafio-final` },
  ],
  rewards: { learn: 4, writing: 6, ouvir: 6, words: 6, summit: 10 },
};

export const RULES: RuleDefinition[] = [VOGAIS_LONGAS, PARTICULAS, SOKUON];
export const RULE_MODULES: Module[] = RULES.map((rule) => rule.module);
export const RULE_CHARACTERS: Character[] = RULES.flatMap((rule) => rule.characters);
export const RULE_WORDS: Word[] = RULES.flatMap((rule) => rule.words);
export const RULE_EXERCISES: Exercise[] = RULES.flatMap((rule) => rule.exercises);

export function ruleFor(moduleId: string): RuleDefinition | undefined {
  return RULES.find((rule) => rule.module.id === moduleId);
}
export const isRuleModule = (moduleId: string) => !!ruleFor(moduleId);

/** Kana sem leitura própria: aparecem nas palavras e no teclado, mas nunca viram pergunta de leitura de caractere. */
export const SOUNDLESS_KANA = new Set(['っ']);

/** Símbolo do cartão do módulo: o primeiro caractere, ou o símbolo da regra (Vogais longas e Partículas não têm caracteres). */
export function moduleSymbol(moduleId: string, characters: Pick<Character, 'module_id' | 'japanese_character' | 'order_index'>[]): string {
  const own = characters.filter((c) => c.module_id === moduleId).sort((a, b) => a.order_index - b.order_index)[0]?.japanese_character;
  return own ?? ruleFor(moduleId)?.symbol ?? '学';
}

/** Mapas curtos: os nós ocupam pontos do caminho da montanha e o último fica sempre no cume. */
const ANCHOR_INDEXES: Record<number, number[]> = { 4: [0, 2, 4, 6], 5: [0, 2, 3, 5, 6] };
export function ruleJourney(rule: RuleDefinition, anchors: [number, number][]): JourneyStep[] {
  const indexes = ANCHOR_INDEXES[rule.steps.length] ?? rule.steps.map((_, i) => i);
  return rule.steps.map((step, i) => ({ ...step, number: i + 1, coords: [...anchors[indexes[i]]] as [number, number] }));
}
