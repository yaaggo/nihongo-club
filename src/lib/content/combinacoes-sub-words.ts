import type { Word } from '@/types';
import { COMBINACOES_WORDS } from './combinacoes';
import { COMBO_GROUPS, comboSubModuleId, type ComboGroupId } from '@/lib/journey/combinacoes';

/**
 * Vocabulário dos submódulos de Combinações: 3 palavras por grupo, uma para cada som.
 * Regra: cada grupo só usa combinações do próprio grupo e dos anteriores, na palavra e no exemplo.
 * Os sons raros (みゅ, びゅ, ぴゃ, ぴゅ) só existem em onomatopeias; foram marcados na dica.
 */
type Vocab = [text: string, meaning: string];
type SubExample = [japanese: string, romaji: string, translation: string, vocabulary: Vocab[], tip: string];

function reuseWord(group: ComboGroupId, id: string): Word {
  const word = COMBINACOES_WORDS.find(item => item.id === id);
  if (!word) throw new Error(`Palavra de referência ausente: ${id}`);
  return { ...word, id: `${id}-sub`, module_id: comboSubModuleId(group) };
}

function subWord(group: ComboGroupId, slug: string, kana: string, romaji: string, meaning: string, aliases: string[], kanji: string | null, example: SubExample): Word {
  const [japanese, exampleRomaji, translation, vocabulary, tip] = example;
  return {
    id: `word-combo-${group}-${slug}`, module_id: comboSubModuleId(group), kana, romaji, meaning, aliases: [meaning, ...aliases], kanji,
    example: { japanese, romaji: exampleRomaji, translation, vocabulary: vocabulary.map(([text, vocabMeaning]) => ({ text, meaning: vocabMeaning })), tip },
  };
}

const OBJ: Vocab = ['を', 'marca o objeto da ação'];
const SUBJ: Vocab = ['が', 'marca o sujeito'];
const TOPIC: Vocab = ['は', 'marca o tópico'];
const POLITE: Vocab = ['です', 'forma educada'];

const words: Record<ComboGroupId, Word[]> = {
  ky: ['word-combo-kyaku', 'word-combo-kyuu', 'word-combo-kyou'].map(id => reuseWord('ky', id)),
  sh: ['word-combo-shashin', 'word-combo-shumi', 'word-combo-shokuji'].map(id => reuseWord('sh', id)),
  ch: [
    ...['word-combo-ocha', 'word-combo-chuui'].map(id => reuseWord('ch', id)),
    // Substitui ちょう (borboleta) desde 15/11/2026.
    subWord('ch', 'choudo', 'ちょうど', 'choudo', 'exatamente', ['bem na hora', 'justamente'], null, ['いま ちょうど さんじです。', 'Ima choudo sanji desu.', 'Agora são exatamente três horas.', [['いま', 'agora'], ['ちょうど', 'exatamente'], ['さんじ', 'três horas'], POLITE], 'ちょう tem vogal longa: ちょ + う.']),
  ],
  ny: [
    subWord('ny', 'konnyaku', 'こんにゃく', 'konnyaku', 'konjac', ['konnyaku', 'gelatina de konjac'], null, ['こんにゃくを たべます。', 'Konnyaku o tabemasu.', 'Como konjac.', [['こんにゃく', 'konjac'], OBJ, ['たべます', 'como']], 'こんにゃく é uma massa gelatinosa feita da raiz de konjac; o ん soma um n antes de にゃ.']),
    subWord('ny', 'nyuugaku', 'にゅうがく', 'nyuugaku', 'ingresso na escola', ['entrada na escola', 'matrícula'], '入学', ['しがつに にゅうがくします。', 'Shigatsu ni nyuugaku shimasu.', 'Entro na escola em abril.', [['しがつ', 'abril'], ['に', 'indica o momento'], ['にゅうがくします', 'entro na escola']], 'にゅう termina com vogal longa: にゅ + う.']),
    // Substitui にょうぼう (esposa, antiquado) desde 15/11/2026: não há palavra comum com にょ.
    subWord('ny', 'nyoronyoro', 'にょろにょろ', 'nyoronyoro', 'rastejando', ['serpenteando', 'ondulando'], null, ['へびが にょろにょろ うごきます。', 'Hebi ga nyoronyoro ugokimasu.', 'A cobra se move serpenteando.', [['へび', 'cobra'], SUBJ, ['にょろにょろ', 'serpenteando'], ['うごきます', 'se move']], 'にょ é raro: aparece sobretudo em onomatopeias como にょろにょろ, o jeito de uma cobra se mover.']),
  ],
  hy: [
    reuseWord('hy', 'word-combo-hyaku'),
    subWord('hy', 'hyuuga', 'ひゅうが', 'hyuuga', 'Hyuga', ['Hyūga', 'hyuga'], '日向', ['ひゅうがは みやざきに あります。', 'Hyuuga wa Miyazaki ni arimasu.', 'Hyuga fica em Miyazaki.', [['ひゅうが', 'Hyuga'], TOPIC, ['みやざき', 'Miyazaki'], ['に', 'indica o lugar'], ['あります', 'fica']], 'ひゅ é raro: aparece sobretudo em nomes de lugares e de pessoas, como Hyuga.']),
    subWord('hy', 'hyou', 'ひょう', 'hyou', 'leopardo', ['granizo'], '豹', ['ひょうは はやいです。', 'Hyou wa hayai desu.', 'O leopardo é rápido.', [['ひょう', 'leopardo'], TOPIC, ['はやい', 'rápido'], POLITE], 'ひょう pode ser leopardo (豹) ou granizo (雹), conforme o kanji.']),
  ],
  my: [
    subWord('my', 'myaku', 'みゃく', 'myaku', 'pulso', ['veia'], '脈', ['みゃくを はかります。', 'Myaku o hakarimasu.', 'Meço o pulso.', [['みゃく', 'pulso'], OBJ, ['はかります', 'meço']], 'みゃく vem de 脈 e indica o pulso ou a pulsação.']),
    subWord('my', 'myuumyuu', 'みゅうみゅう', 'myuumyuu', 'miau miau', ['miado'], null, ['ねこが みゅうみゅう ないています。', 'Neko ga myuumyuu naite imasu.', 'O gatinho está miando.', [['ねこ', 'gato'], SUBJ, ['みゅうみゅう', 'miau miau'], ['ないています', 'está miando']], 'みゅ só aparece em palavras onomatopeicas: aqui, o miado fraco de um gatinho.']),
    subWord('my', 'myouji', 'みょうじ', 'myouji', 'sobrenome', ['nome de família'], '苗字', ['みょうじを かきます。', 'Myouji o kakimasu.', 'Escrevo o sobrenome.', [['みょうじ', 'sobrenome'], OBJ, ['かきます', 'escrevo']], 'みょうじ é o sobrenome; なまえ é o nome.']),
  ],
  ry: [
    subWord('ry', 'ryaku', 'りゃく', 'ryaku', 'abreviação', ['abreviar', 'omissão'], '略', ['なまえを りゃくします。', 'Namae o ryaku shimasu.', 'Abrevio o nome.', [['なまえ', 'nome'], OBJ, ['りゃくします', 'abrevio']], 'りゃく + します forma o verbo “abreviar”.']),
    subWord('ry', 'ryuu', 'りゅう', 'ryuu', 'dragão', [], '竜', ['りゅうは そらを とびます。', 'Ryuu wa sora o tobimasu.', 'O dragão voa pelo céu.', [['りゅう', 'dragão'], TOPIC, ['そら', 'céu'], OBJ, ['とびます', 'voa']], 'りゅう termina com vogal longa: りゅ + う.']),
    reuseWord('ry', 'word-combo-ryokou'),
  ],
  gy: [
    subWord('gy', 'gyaku', 'ぎゃく', 'gyaku', 'oposto', ['contrário', 'inverso'], '逆', ['ぎゃくの ほうこうです。', 'Gyaku no houkou desu.', 'É a direção oposta.', [['ぎゃく', 'oposto'], ['の', 'liga os dois termos'], ['ほうこう', 'direção'], POLITE], 'ぎゃく aparece também em ぎゃくに, “ao contrário”.']),
    reuseWord('gy', 'word-combo-gyuunyuu'),
    subWord('gy', 'gyouza', 'ぎょうざ', 'gyouza', 'guioza', ['gyoza', 'pastel japonês'], '餃子', ['ぎょうざを つくります。', 'Gyouza o tsukurimasu.', 'Faço guioza.', [['ぎょうざ', 'guioza'], OBJ, ['つくります', 'faço']], 'ぎょうざ são pastéis recheados, cozidos na frigideira ou no vapor.']),
  ],
  j: [
    subWord('j', 'jagaimo', 'じゃがいも', 'jagaimo', 'batata', [], null, ['じゃがいもを かいます。', 'Jagaimo o kaimasu.', 'Compro batatas.', [['じゃがいも', 'batata'], OBJ, ['かいます', 'compro']], 'じゃがいも costuma ser escrito em hiragana.']),
    reuseWord('j', 'word-combo-juu'),
    subWord('j', 'jouzu', 'じょうず', 'jouzu', 'habilidoso', ['bom em', 'hábil'], '上手', ['うたが じょうずです。', 'Uta ga jouzu desu.', 'Canto bem.', [['うた', 'canção'], SUBJ, ['じょうず', 'habilidoso'], POLITE], 'Com じょうず, aquilo em que se tem habilidade vem marcado com が.']),
  ],
  by: [
    subWord('by', 'sanbyaku', 'さんびゃく', 'sanbyaku', 'trezentos', ['300'], '三百', ['ほんは さんびゃくえんです。', 'Hon wa sanbyaku en desu.', 'O livro custa trezentos ienes.', [['ほん', 'livro'], TOPIC, ['さんびゃく', 'trezentos'], ['えん', 'ienes'], POLITE], 'Depois do 3, ひゃく (cem) vira びゃく: さんびゃく.']),
    subWord('by', 'byuubyuu', 'びゅうびゅう', 'byuubyuu', 'som do vento forte', ['vento forte', 'assobio do vento'], null, ['かぜが びゅうびゅう ふきます。', 'Kaze ga byuubyuu fukimasu.', 'O vento sopra rugindo.', [['かぜ', 'vento'], SUBJ, ['びゅうびゅう', 'rugindo'], ['ふきます', 'sopra']], 'びゅ só aparece em onomatopeias: aqui, o som do vento forte.']),
    reuseWord('by', 'word-combo-byouin'),
  ],
  py: [
    // Substitui ぴゃあぴゃあ desde 15/11/2026: com o っ ensinado antes das Combinações, ぴゃ ganha um número de verdade.
    subWord('py', 'happyaku', 'はっぴゃく', 'happyaku', 'oitocentos', ['800'], '八百', ['ほんは はっぴゃくえんです。', 'Hon wa happyakuen desu.', 'O livro custa oitocentos ienes.', [['ほん', 'livro'], TOPIC, ['はっぴゃくえん', 'oitocentos ienes'], POLITE], 'はち (oito) + ひゃく (cem) vira はっぴゃく: a pausa do っ e o ぴゃ, como em ろっぴゃく (seiscentos).']),
    subWord('py', 'pyuupyuu', 'ぴゅうぴゅう', 'pyuupyuu', 'assobio do vento', ['assobio', 'sopro do vento'], null, ['かぜが ぴゅうぴゅう ふいています。', 'Kaze ga pyuupyuu fuite imasu.', 'O vento está assobiando.', [['かぜ', 'vento'], SUBJ, ['ぴゅうぴゅう', 'assobiando'], ['ふいています', 'está soprando']], 'ぴゅ só aparece em onomatopeias: aqui, o assobio do vento.']),
    subWord('py', 'pyonpyon', 'ぴょんぴょん', 'pyonpyon', 'pulando', ['saltitando', 'pulinhos'], null, ['うさぎが ぴょんぴょん はねます。', 'Usagi ga pyonpyon hanemasu.', 'O coelho pula saltitando.', [['うさぎ', 'coelho'], SUBJ, ['ぴょんぴょん', 'saltitando'], ['はねます', 'pula']], 'ぴょんぴょん imita o som de pulinhos repetidos.']),
  ],
};

export function comboSubWords(group: ComboGroupId): Word[] { return words[group]; }
export const COMBO_SUB_ALL_WORDS: Word[] = COMBO_GROUPS.flatMap(group => words[group.id]);
