import type { Word } from '@/types';
import { DAKUTEN_WORDS } from './dakuten';
import { DAKUTEN_GROUPS, type DakutenGroupId } from '@/lib/journey/dakuten';
import { DAKUTEN_G_WORDS, dakutenFamilyModuleId } from './dakuten-family';

/**
 * Draft vocabulary for the independent families Z, D, B and P (7 words each, like G).
 * Rule: a family only uses voiced kana from its own row and earlier rows, in the word and in the example.
 * Not published: the migration will persist these later.
 */
type Vocab = [text: string, meaning: string];
type FamilyExample = [japanese: string, romaji: string, translation: string, vocabulary: Vocab[], tip: string];

function reuseWord(group: DakutenGroupId, id: string): Word {
  const word = DAKUTEN_WORDS.find(item => item.id === id);
  if (!word) throw new Error(`Palavra de referência ausente: ${id}`);
  return { ...word, id: `${id}-family`, module_id: dakutenFamilyModuleId(group) };
}

function familyWord(group: DakutenGroupId, slug: string, kana: string, romaji: string, meaning: string, kanji: string | null, example: FamilyExample): Word {
  const [japanese, exampleRomaji, translation, vocabulary, tip] = example;
  return {
    id: `word-daku-${group}-${slug}`, module_id: dakutenFamilyModuleId(group), kana, romaji, meaning, aliases: [meaning], kanji,
    example: { japanese, romaji: exampleRomaji, translation, vocabulary: vocabulary.map(([text, vocabMeaning]) => ({ text, meaning: vocabMeaning })), tip },
  };
}

const OBJ: Vocab = ['を', 'marca o objeto da ação'];
const SUBJ: Vocab = ['が', 'marca o sujeito'];
const TOPIC: Vocab = ['は', 'marca o tópico'];
const POLITE: Vocab = ['です', 'forma educada'];

export const DAKUTEN_Z_WORDS: Word[] = [
  reuseWord('z', 'word-daku-jikan'), reuseWord('z', 'word-daku-mizu'), reuseWord('z', 'word-daku-kazoku'),
  familyWord('z', 'kaze', 'かぜ', 'kaze', 'vento', '風', ['かぜが ふきます。', 'Kaze ga fukimasu.', 'O vento sopra.', [['かぜ', 'vento'], SUBJ, ['ふきます', 'sopra']], '風 significa vento; 風邪, com a mesma leitura, significa resfriado.']),
  familyWord('z', 'zou', 'ぞう', 'zou', 'elefante', '象', ['ぞうを みました。', 'Zou o mimashita.', 'Vi um elefante.', [['ぞう', 'elefante'], OBJ, ['みました', 'vi']], 'ぞう termina com uma vogal longa: ぞ + う.']),
  familyWord('z', 'suzume', 'すずめ', 'suzume', 'pardal', '雀', ['すずめを みました。', 'Suzume o mimashita.', 'Vi um pardal.', [['すずめ', 'pardal'], OBJ, ['みました', 'vi']], 'すずめ é um pequeno pássaro muito comum no Japão.']),
  familyWord('z', 'hiza', 'ひざ', 'hiza', 'joelho', '膝', ['ひざが いたい。', 'Hiza ga itai.', 'Meu joelho dói.', [['ひざ', 'joelho'], SUBJ, ['いたい', 'dói']], 'いたい expressa dor em uma frase informal.']),
];

export const DAKUTEN_D_WORDS: Word[] = [
  reuseWord('d', 'word-daku-denki'), reuseWord('d', 'word-daku-deguchi'),
  familyWord('d', 'karada', 'からだ', 'karada', 'corpo', '体', ['からだを うごかします。', 'Karada o ugokashimasu.', 'Movimento o corpo.', [['からだ', 'corpo'], OBJ, ['うごかします', 'movo']], 'からだ pode indicar o corpo ou a saúde física, conforme o contexto.']),
  familyWord('d', 'kodomo', 'こども', 'kodomo', 'criança', '子供', ['こどもが わらいます。', 'Kodomo ga waraimasu.', 'A criança ri.', [['こども', 'criança'], SUBJ, ['わらいます', 'ri']], 'こども serve para uma criança ou para crianças em geral.']),
  familyWord('d', 'tsuzuku', 'つづく', 'tsuduku', 'continuar', '続く', ['あめが つづく。', 'Ame ga tsuzuku.', 'A chuva continua.', [['あめ', 'chuva'], SUBJ, ['つづく', 'continua']], 'Em つづく, o segundo つ ganha dakuten e se lê zu.']),
  familyWord('d', 'hanaji', 'はなぢ', 'hanadi', 'sangramento nasal', '鼻血', ['はなぢが でました。', 'Hanaji ga demashita.', 'Saiu sangue do nariz.', [['はなぢ', 'sangramento nasal'], SUBJ, ['でました', 'saiu']], 'はな (nariz) + ち (sangue): na junção, ち vira ぢ, que se lê ji.']),
  familyWord('d', 'daidokoro', 'だいどころ', 'daidokoro', 'cozinha', '台所', ['だいどころで のみます。', 'Daidokoro de nomimasu.', 'Bebo na cozinha.', [['だいどころ', 'cozinha'], ['で', 'indica o local da ação'], ['のみます', 'bebo']], 'で depois de um lugar indica onde a ação acontece.']),
];

export const DAKUTEN_B_WORDS: Word[] = [
  familyWord('b', 'soba', 'そば', 'soba', 'macarrão soba', '蕎麦', ['そばが すきです。', 'Soba ga suki desu.', 'Gosto de soba.', [['そば', 'macarrão soba'], SUBJ, ['すき', 'gostar'], POLITE], 'Com すき, o que se gosta vem marcado com が.']),
  familyWord('b', 'buta', 'ぶた', 'buta', 'porco', '豚', ['ぶたは かわいいです。', 'Buta wa kawaii desu.', 'O porco é fofo.', [['ぶた', 'porco'], TOPIC, ['かわいい', 'fofo'], POLITE], 'かわいい descreve algo fofo ou gracioso.']),
  familyWord('b', 'hebi', 'へび', 'hebi', 'cobra', '蛇', ['へびが こわいです。', 'Hebi ga kowai desu.', 'Tenho medo de cobra.', [['へび', 'cobra'], SUBJ, ['こわい', 'assustador'], POLITE], 'Em japonês, o que dá medo costuma vir marcado com が.']),
  familyWord('b', 'boushi', 'ぼうし', 'boushi', 'chapéu', '帽子', ['ぼうしを かぶります。', 'Boushi o kaburimasu.', 'Uso um chapéu.', [['ぼうし', 'chapéu'], OBJ, ['かぶります', 'visto na cabeça']], 'かぶります é o verbo para pôr algo na cabeça.']),
  familyWord('b', 'tabemono', 'たべもの', 'tabemono', 'comida', '食べ物', ['たべものを かいます。', 'Tabemono o kaimasu.', 'Compro comida.', [['たべもの', 'comida'], OBJ, ['かいます', 'compro']], 'たべもの vem de たべる (comer) + もの (coisa).']),
  familyWord('b', 'bangohan', 'ばんごはん', 'bangohan', 'jantar', '晩ご飯', ['ばんごはんを つくります。', 'Bangohan o tsukurimasu.', 'Preparo o jantar.', [['ばんごはん', 'jantar'], OBJ, ['つくります', 'preparo']], 'ばん significa noite e ごはん, refeição.']),
  familyWord('b', 'abunai', 'あぶない', 'abunai', 'perigoso', '危ない', ['ここは あぶない。', 'Koko wa abunai.', 'Aqui é perigoso.', [['ここ', 'aqui'], TOPIC, ['あぶない', 'perigoso']], 'あぶない também serve de aviso: “cuidado!”.']),
];

export const DAKUTEN_P_WORDS: Word[] = [
  familyWord('p', 'pan', 'ぱん', 'pan', 'pão', null, ['ぱんを たべます。', 'Pan o tabemasu.', 'Como pão.', [['ぱん', 'pão'], OBJ, ['たべます', 'como']], 'ぱん vem do português “pão”.']),
  familyWord('p', 'pen', 'ぺん', 'pen', 'caneta', null, ['ぺんを かします。', 'Pen o kashimasu.', 'Empresto a caneta.', [['ぺん', 'caneta'], OBJ, ['かします', 'empresto']], 'ぺん vem do inglês “pen”.']),
  familyWord('p', 'enpitsu', 'えんぴつ', 'enpitsu', 'lápis', '鉛筆', ['えんぴつで かきます。', 'Enpitsu de kakimasu.', 'Escrevo com lápis.', [['えんぴつ', 'lápis'], ['で', 'indica o meio'], ['かきます', 'escrevo']], 'Aqui で indica o instrumento usado.']),
  familyWord('p', 'sanpo', 'さんぽ', 'sanpo', 'passeio', '散歩', ['こうえんを さんぽします。', 'Kouen o sanpo shimasu.', 'Passeio pelo parque.', [['こうえん', 'parque'], OBJ, ['さんぽします', 'passeio']], 'さんぽ + します forma o verbo “passear”.']),
  familyWord('p', 'tenpura', 'てんぷら', 'tenpura', 'tempurá', null, ['てんぷらが すきです。', 'Tenpura ga suki desu.', 'Gosto de tempurá.', [['てんぷら', 'tempurá'], SUBJ, ['すき', 'gostar'], POLITE], 'てんぷら é um prato frito empanado.']),
  familyWord('p', 'tanpopo', 'たんぽぽ', 'tanpopo', 'dente-de-leão', '蒲公英', ['たんぽぽが さきました。', 'Tanpopo ga sakimashita.', 'O dente-de-leão floresceu.', [['たんぽぽ', 'dente-de-leão'], SUBJ, ['さきました', 'floresceu']], 'さきました é o passado de さきます (florescer).']),
  familyWord('p', 'panya', 'ぱんや', 'panya', 'padaria', 'パン屋', ['ぱんやは あそこです。', 'Panya wa asoko desu.', 'A padaria fica ali.', [['ぱんや', 'padaria'], TOPIC, ['あそこ', 'ali'], POLITE], 'や depois de um produto indica a loja que o vende.']),
];

export function dakutenFamilyWords(groupId: DakutenGroupId): Word[] {
  return { g: DAKUTEN_G_WORDS, z: DAKUTEN_Z_WORDS, d: DAKUTEN_D_WORDS, b: DAKUTEN_B_WORDS, p: DAKUTEN_P_WORDS }[groupId];
}

export const DAKUTEN_FAMILY_ALL_WORDS: Word[] = DAKUTEN_GROUPS.flatMap(group => dakutenFamilyWords(group.id));
