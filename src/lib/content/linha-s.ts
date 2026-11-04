import type { Module, Character, Word, Exercise, StageChallenge } from '@/types';

export const LINHA_S_MODULE: Module = {
  id: 'hiragana-linha-s', stage_id: 'hiragana', slug: 'linha-s', title: 'Linha S',
  description: 'Consoante S com o som especial "shi".', order_index: 3, is_available: true,
};

export const LINHA_S_CHARACTERS: Character[] = [
  { id: 'hiragana-sa', module_id: LINHA_S_MODULE.id, japanese_character: 'さ', romaji: 'sa', stroke_count: 3, order_index: 1,
    pronunciation: 'Som de "sa" em "sapo", com a vogal curta e clara.',
    mnemonic: 'Lembra o き com uma barra a menos. Na escrita à mão, termine com uma curva separada abaixo.' },
  { id: 'hiragana-shi', module_id: LINHA_S_MODULE.id, japanese_character: 'し', romaji: 'shi', stroke_count: 1, order_index: 2,
    pronunciation: 'Som de "xi" em "xícara". Esta combinação se lê "shi", e não "si".',
    mnemonic: 'Um anzol comprido: desça e curve suavemente para a direita, sem levantar o lápis.' },
  { id: 'hiragana-su', module_id: LINHA_S_MODULE.id, japanese_character: 'す', romaji: 'su', stroke_count: 2, order_index: 3,
    pronunciation: 'Som de "s" seguido de um "u" curto, com os lábios relaxados.',
    mnemonic: 'Uma linha horizontal e um fio que desce, faz um pequeno laço e continua para baixo.' },
  { id: 'hiragana-se', module_id: LINHA_S_MODULE.id, japanese_character: 'せ', romaji: 'se', stroke_count: 3, order_index: 4,
    pronunciation: 'Som de "se" em "seda", sem transformar o som em "si".',
    mnemonic: 'Uma prateleira atravessada por dois suportes. O último traço desce e dobra para a direita.' },
  { id: 'hiragana-so', module_id: LINHA_S_MODULE.id, japanese_character: 'そ', romaji: 'so', stroke_count: 1, order_index: 5,
    pronunciation: 'Som de "so", com a vogal "o" curta, sem acrescentar um "u" no final.',
    mnemonic: 'Um pequeno zigue-zague que termina em uma curva longa. Pratique a forma contínua de um traço.' },
];

export const LINHA_S_WORDS: Word[] = [
  ['sushi', 'すし', 'sushi', 'sushi', ['comida japonesa']],
  ['shiso', 'しそ', 'shiso', 'shiso', ['erva aromática', 'perila']],
  ['suso', 'すそ', 'suso', 'barra de roupa', ['barra', 'bainha']],
  ['susu', 'すす', 'susu', 'fuligem', ['a fuligem']],
  ['asa', 'あさ', 'asa', 'manhã', ['a manhã']],
  ['ashi', 'あし', 'ashi', 'pé', ['perna', 'o pé']],
  ['ishi', 'いし', 'ishi', 'pedra', ['a pedra']],
  ['isu', 'いす', 'isu', 'cadeira', ['a cadeira']],
  ['ushi', 'うし', 'ushi', 'vaca', ['boi', 'bovino']],
  ['kasa', 'かさ', 'kasa', 'guarda-chuva', ['guarda chuva']],
  ['kushi', 'くし', 'kushi', 'pente', ['o pente']],
  ['kusa', 'くさ', 'kusa', 'grama', ['capim', 'erva']],
  ['shio', 'しお', 'shio', 'sal', ['o sal']],
  ['suki', 'すき', 'suki', 'gostar', ['gostar de', 'preferido']],
  ['sekai', 'せかい', 'sekai', 'mundo', ['o mundo']],
  ['soko', 'そこ', 'soko', 'ali', ['aí', 'nesse lugar']],
  ['sukoshi', 'すこし', 'sukoshi', 'um pouco', ['pouco']],
  ['suika', 'すいか', 'suika', 'melancia', ['a melancia']],
  ['oishii', 'おいしい', 'oishii', 'delicioso', ['deliciosa', 'gostoso', 'gostosa']],
  ['seikai', 'せいかい', 'seikai', 'resposta correta', ['resposta certa', 'solução correta']],
].map(([id, kana, romaji, meaning, aliases]) => ({
  id: `word-s-${id}`, module_id: LINHA_S_MODULE.id,
  kana: kana as string, romaji: romaji as string, meaning: meaning as string, aliases: aliases as string[],
}));

export const LINHA_S_EXERCISES: Exercise[] = [
  { id: 'ex-hiragana-s-char-romaji', module_id: LINHA_S_MODULE.id, slug: 'leitura-linha-s', title: 'Leitura em Romaji (Linha S)',
    description: 'Pratique leitura e audição de sa, shi, su, se e so, revisando Vogais e Linha K.', exercise_type: 'char_to_romaji', question_count: 12, order_index: 1, is_available: true },
  { id: 'ex-hiragana-s-romaji-char', module_id: LINHA_S_MODULE.id, slug: 'identificacao-linha-s', title: 'Reconhecimento de Caracteres (Linha S)',
    description: 'Leia o Romaji e identifique o caractere, usando o teclado cumulativo de Hiragana.', exercise_type: 'romaji_to_char', question_count: 12, order_index: 2, is_available: true },
  { id: 'ex-hiragana-s-words-speedrun', module_id: LINHA_S_MODULE.id, slug: 'palavras-contra-o-tempo', title: 'Palavras contra o tempo',
    description: 'Leitura, significado, montagem e audição do vocabulário acumulado, sem ajuda e com cronômetro.', exercise_type: 'word', question_count: 24, order_index: 3, is_available: true },
  { id: 'ex-hiragana-s-final', module_id: LINHA_S_MODULE.id, slug: 'desafio-final-progressivo', title: 'Desafio final',
    description: '48 questões de dificuldade crescente com todos os formatos e conteúdos de Vogais, Linha K e Linha S.', exercise_type: 'mixed', question_count: 48, order_index: 4, is_available: true },
];

export const LINHA_S_CHALLENGE: StageChallenge = {
  id: 'challenge-linha-s-tempo', stage_id: 'hiragana', slug: 'modo-tempo-linha-s', title: 'Modo Tempo — Linha S',
  description: 'Responda o máximo que conseguir em 60 segundos com conteúdos de Vogais, Linha K e Linha S. O primeiro erro encerra a partida.',
  max_errors: 1, time_limit_ms: 60000, is_available: true,
};
