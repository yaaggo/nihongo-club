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

function familyWord(group: DakutenGroupId, slug: string, kana: string, romaji: string, meaning: string, kanji: string | null, example: FamilyExample, aliases: string[] = []): Word {
  const [japanese, exampleRomaji, translation, vocabulary, tip] = example;
  return {
    id: `word-daku-${group}-${slug}`, module_id: dakutenFamilyModuleId(group), kana, romaji, meaning, aliases: [meaning, ...aliases], kanji,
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
  familyWord('z', 'kanji', 'かんじ', 'kanji', 'kanji', '漢字', ['かんじを かきます。', 'Kanji o kakimasu.', 'Escrevo kanji.', [['かんじ', 'kanji'], OBJ, ['かきます', 'escrevo']], 'かんじ são os ideogramas de origem chinesa usados junto com o hiragana.'], ['ideograma']),
  familyWord('z', 'shizuka', 'しずか', 'shizuka', 'silencioso', '静か', ['しずかな へや。', 'Shizuka na heya.', 'Um quarto silencioso.', [['しずかな', 'silencioso'], ['へや', 'quarto']], 'Antes de um substantivo, しずか ganha な: しずかな へや. Também pode significar calmo ou tranquilo.'], ['silenciosa', 'quieto', 'tranquilo']),
  familyWord('z', 'zannen', 'ざんねん', 'zannen', 'que pena', '残念', ['ああ、ざんねん。', 'Aa, zannen.', 'Ah, que pena.', [['ああ', 'ah'], ['ざんねん', 'que pena']], 'ざんねん expressa pena ou decepção com algo que não deu certo.'], ['lamentável', 'pena']),
];

export const DAKUTEN_D_WORDS: Word[] = [
  reuseWord('d', 'word-daku-denki'), reuseWord('d', 'word-daku-deguchi'),
  familyWord('d', 'karada', 'からだ', 'karada', 'corpo', '体', ['からだを うごかします。', 'Karada o ugokashimasu.', 'Movimento o corpo.', [['からだ', 'corpo'], OBJ, ['うごかします', 'movo']], 'からだ pode indicar o corpo ou a saúde física, conforme o contexto.']),
  familyWord('d', 'kodomo', 'こども', 'kodomo', 'criança', '子供', ['こどもが わらいます。', 'Kodomo ga waraimasu.', 'A criança ri.', [['こども', 'criança'], SUBJ, ['わらいます', 'ri']], 'こども serve para uma criança ou para crianças em geral.']),
  familyWord('d', 'tsuzuku', 'つづく', 'tsuduku', 'continuar', '続く', ['あめが つづく。', 'Ame ga tsuzuku.', 'A chuva continua.', [['あめ', 'chuva'], SUBJ, ['つづく', 'continua']], 'Em つづく, o segundo つ ganha dakuten e se lê zu.']),
  familyWord('d', 'hanaji', 'はなぢ', 'hanadi', 'sangramento nasal', '鼻血', ['はなぢが でました。', 'Hanaji ga demashita.', 'Saiu sangue do nariz.', [['はなぢ', 'sangramento nasal'], SUBJ, ['でました', 'saiu']], 'はな (nariz) + ち (sangue): na junção, ち vira ぢ, que se lê ji.']),
  familyWord('d', 'tomodachi', 'ともだち', 'tomodachi', 'amigo', '友達', ['ともだちが きます。', 'Tomodachi ga kimasu.', 'Meu amigo vem.', [['ともだち', 'amigo'], SUBJ, ['きます', 'vem']], 'ともだち serve para um ou mais amigos.'], ['amiga', 'amigos']),
];

export const DAKUTEN_B_WORDS: Word[] = [
  familyWord('b', 'soba', 'そば', 'soba', 'macarrão soba', '蕎麦', ['そばが すきです。', 'Soba ga suki desu.', 'Gosto de soba.', [['そば', 'macarrão soba'], SUBJ, ['すき', 'gostar'], POLITE], 'Com すき, o que se gosta vem marcado com が.']),
  familyWord('b', 'kotoba', 'ことば', 'kotoba', 'palavra', '言葉', ['この ことばの いみは なんですか。', 'Kono kotoba no imi wa nan desu ka.', 'O que significa esta palavra?', [['この', 'esta'], ['ことば', 'palavra'], ['の', 'liga as palavras'], ['いみ', 'significado'], TOPIC, ['なん', 'o quê'], POLITE, ['か', 'marca a pergunta']], 'ことば pode ser uma palavra ou uma língua inteira.'], ['língua', 'idioma']),
  familyWord('b', 'sabishii', 'さびしい', 'sabishii', 'solitário', '寂しい', ['ひとりで さびしいです。', 'Hitori de sabishii desu.', 'Sozinho, eu me sinto solitário.', [['ひとり', 'sozinho'], ['で', 'indica a condição'], ['さびしい', 'solitário'], POLITE], 'さびしい expressa solidão ou saudade de alguém.'], ['solitária', 'sozinho']),
  familyWord('b', 'boushi', 'ぼうし', 'boushi', 'chapéu', '帽子', ['ぼうしを かぶります。', 'Boushi o kaburimasu.', 'Uso um chapéu.', [['ぼうし', 'chapéu'], OBJ, ['かぶります', 'visto na cabeça']], 'かぶります é o verbo para pôr algo na cabeça.']),
  familyWord('b', 'tabemono', 'たべもの', 'tabemono', 'comida', '食べ物', ['たべものを かいます。', 'Tabemono o kaimasu.', 'Compro comida.', [['たべもの', 'comida'], OBJ, ['かいます', 'compro']], 'たべもの vem de たべる (comer) + もの (coisa).']),
  familyWord('b', 'bangohan', 'ばんごはん', 'bangohan', 'jantar', '晩ご飯', ['ばんごはんを つくります。', 'Bangohan o tsukurimasu.', 'Preparo o jantar.', [['ばんごはん', 'jantar'], OBJ, ['つくります', 'preparo']], 'ばん significa noite e ごはん, refeição.']),
  familyWord('b', 'abunai', 'あぶない', 'abunai', 'perigoso', '危ない', ['ここは あぶない。', 'Koko wa abunai.', 'Aqui é perigoso.', [['ここ', 'aqui'], TOPIC, ['あぶない', 'perigoso']], 'あぶない também serve de aviso: “cuidado!”.']),
];

export const DAKUTEN_P_WORDS: Word[] = [
  // ぱん, ぺん e ぱんや saíram em 15/11/2026: em japonês real se escrevem em katakana (パン, ペン, パン屋).
  familyWord('p', 'shinpai', 'しんぱい', 'shinpai', 'preocupação', '心配', ['しんぱいしないで ください。', 'Shinpai shinaide kudasai.', 'Não se preocupe.', [['しんぱいしないで', 'sem se preocupar'], ['ください', 'por favor']], 'しんぱい + します forma o verbo “preocupar-se”.'], ['preocupar', 'preocupar-se']),
  familyWord('p', 'senpai', 'せんぱい', 'senpai', 'veterano', '先輩', ['せんぱいに ききます。', 'Senpai ni kikimasu.', 'Pergunto ao meu veterano.', [['せんぱい', 'veterano'], ['に', 'indica a quem'], ['ききます', 'pergunto']], 'せんぱい é quem entrou antes na escola ou no trabalho.'], ['veterana', 'senpai']),
  familyWord('p', 'enpitsu', 'えんぴつ', 'enpitsu', 'lápis', '鉛筆', ['えんぴつで かきます。', 'Enpitsu de kakimasu.', 'Escrevo com lápis.', [['えんぴつ', 'lápis'], ['で', 'indica o meio'], ['かきます', 'escrevo']], 'Aqui で indica o instrumento usado.']),
  familyWord('p', 'sanpo', 'さんぽ', 'sanpo', 'passeio', '散歩', ['こうえんを さんぽします。', 'Kouen o sanpo shimasu.', 'Passeio pelo parque.', [['こうえん', 'parque'], OBJ, ['さんぽします', 'passeio']], 'さんぽ + します forma o verbo “passear”.']),
  familyWord('p', 'tenpura', 'てんぷら', 'tenpura', 'tempurá', null, ['てんぷらが すきです。', 'Tenpura ga suki desu.', 'Gosto de tempurá.', [['てんぷら', 'tempurá'], SUBJ, ['すき', 'gostar'], POLITE], 'てんぷら é um prato frito empanado.']),
  familyWord('p', 'kanpai', 'かんぱい', 'kanpai', 'brinde', '乾杯', ['みんなで かんぱいします。', 'Minna de kanpai shimasu.', 'Brindamos todos juntos.', [['みんな', 'todos'], ['で', 'indica quem faz junto'], ['かんぱいします', 'brindamos']], 'かんぱい! é o “saúde!” dito na hora do brinde.'], ['saúde', 'tim-tim']),
  familyWord('p', 'perapera', 'ぺらぺら', 'perapera', 'fluente', null, ['にほんごが ぺらぺらです。', 'Nihongo ga perapera desu.', 'Ele fala japonês fluentemente.', [['にほんご', 'japonês'], SUBJ, ['ぺらぺら', 'fluente'], POLITE], 'ぺらぺら é uma onomatopeia para quem fala uma língua com fluência.'], ['fluentemente']),
];

export function dakutenFamilyWords(groupId: DakutenGroupId): Word[] {
  return { g: DAKUTEN_G_WORDS, z: DAKUTEN_Z_WORDS, d: DAKUTEN_D_WORDS, b: DAKUTEN_B_WORDS, p: DAKUTEN_P_WORDS }[groupId];
}

export const DAKUTEN_FAMILY_ALL_WORDS: Word[] = DAKUTEN_GROUPS.flatMap(group => dakutenFamilyWords(group.id));
