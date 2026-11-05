export interface CharacterExample {
  kana: string;
  romaji: string;
  meaning: string;
}

export const CHARACTER_EXAMPLES: Record<string, [CharacterExample, CharacterExample]> = {
  // Hiragana Vogais
  'あ': [
    { kana: 'あさ', romaji: 'asa', meaning: 'manhã' },
    { kana: 'あめ', romaji: 'ame', meaning: 'chuva' },
  ],
  'い': [
    { kana: 'いえ', romaji: 'ie', meaning: 'casa' },
    { kana: 'いぬ', romaji: 'inu', meaning: 'cachorro' },
  ],
  'う': [
    { kana: 'うえ', romaji: 'ue', meaning: 'em cima' },
    { kana: 'うみ', romaji: 'umi', meaning: 'mar' },
  ],
  'え': [
    { kana: 'えき', romaji: 'eki', meaning: 'estação' },
    { kana: 'えん', romaji: 'en', meaning: 'iene' },
  ],
  'お': [
    { kana: 'おと', romaji: 'oto', meaning: 'som' },
    { kana: 'おちゃ', romaji: 'ocha', meaning: 'chá' },
  ],
  // Hiragana Linha K
  'か': [
    { kana: 'かさ', romaji: 'kasa', meaning: 'guarda-chuva' },
    { kana: 'かわ', romaji: 'kawa', meaning: 'rio' },
  ],
  'き': [
    { kana: 'き', romaji: 'ki', meaning: 'árvore' },
    { kana: 'きょう', romaji: 'kyou', meaning: 'hoje' },
  ],
  'く': [
    { kana: 'くるま', romaji: 'kuruma', meaning: 'carro' },
    { kana: 'くも', romaji: 'kumo', meaning: 'nuvem' },
  ],
  'け': [
    { kana: 'けさ', romaji: 'kesa', meaning: 'esta manhã' },
    { kana: 'けむり', romaji: 'kemuri', meaning: 'fumaça' },
  ],
  'こ': [
    { kana: 'こども', romaji: 'kodomo', meaning: 'criança' },
    { kana: 'こころ', romaji: 'kokoro', meaning: 'coração' },
  ],
  // Hiragana Linha S
  'さ': [
    { kana: 'かさ', romaji: 'kasa', meaning: 'guarda-chuva' },
    { kana: 'あさ', romaji: 'asa', meaning: 'manhã' },
  ],
  'し': [
    { kana: 'いし', romaji: 'ishi', meaning: 'pedra' },
    { kana: 'あし', romaji: 'ashi', meaning: 'pé' },
  ],
  'す': [
    { kana: 'すし', romaji: 'sushi', meaning: 'sushi' },
    { kana: 'いす', romaji: 'isu', meaning: 'cadeira' },
  ],
  'せ': [
    { kana: 'せかい', romaji: 'sekai', meaning: 'mundo' },
    { kana: 'せいかい', romaji: 'seikai', meaning: 'resposta correta' },
  ],
  'そ': [
    { kana: 'そこ', romaji: 'soko', meaning: 'ali' },
    { kana: 'すそ', romaji: 'suso', meaning: 'barra de roupa' },
  ],
  // Hiragana Linha T — somente caracteres ensinados até este módulo
  'た': [{ kana: 'たこ', romaji: 'tako', meaning: 'polvo' }, { kana: 'たけ', romaji: 'take', meaning: 'bambu' }],
  'ち': [{ kana: 'ちち', romaji: 'chichi', meaning: 'pai' }, { kana: 'ちいさい', romaji: 'chiisai', meaning: 'pequeno' }],
  'つ': [{ kana: 'つき', romaji: 'tsuki', meaning: 'lua' }, { kana: 'つくえ', romaji: 'tsukue', meaning: 'mesa' }],
  'て': [{ kana: 'て', romaji: 'te', meaning: 'mão' }, { kana: 'てつ', romaji: 'tetsu', meaning: 'ferro' }],
  'と': [{ kana: 'とけい', romaji: 'tokei', meaning: 'relógio' }, { kana: 'おと', romaji: 'oto', meaning: 'som' }],
  // Hiragana Linha N
  'な': [{kana:'なつ',romaji:'natsu',meaning:'verão'},{kana:'なか',romaji:'naka',meaning:'dentro'}],
  'に': [{kana:'にく',romaji:'niku',meaning:'carne'},{kana:'にし',romaji:'nishi',meaning:'oeste'}],
  'ぬ': [{kana:'いぬ',romaji:'inu',meaning:'cachorro'},{kana:'ぬの',romaji:'nuno',meaning:'tecido'}],
  'ね': [{kana:'ねこ',romaji:'neko',meaning:'gato'},{kana:'ねつ',romaji:'netsu',meaning:'febre'}],
  'の': [{kana:'のうか',romaji:'nouka',meaning:'agricultor'},{kana:'たのしい',romaji:'tanoshii',meaning:'divertido'}],
  // Hiragana Linha H
  'は': [{kana:'はな',romaji:'hana',meaning:'flor'},{kana:'はこ',romaji:'hako',meaning:'caixa'}],
  'ひ': [{kana:'ひと',romaji:'hito',meaning:'pessoa'},{kana:'ひふ',romaji:'hifu',meaning:'pele'}],
  'ふ': [{kana:'ふね',romaji:'fune',meaning:'barco'},{kana:'ふく',romaji:'fuku',meaning:'roupa'}],
  'へ': [{kana:'へそ',romaji:'heso',meaning:'umbigo'},{kana:'へい',romaji:'hei',meaning:'muro'}],
  'ほ': [{kana:'ほし',romaji:'hoshi',meaning:'estrela'},{kana:'ほね',romaji:'hone',meaning:'osso'}],
  // Hiragana Linha M
  'ま': [{kana:'まえ',romaji:'mae',meaning:'frente'},{kana:'まち',romaji:'machi',meaning:'cidade'}],
  'み': [{kana:'みせ',romaji:'mise',meaning:'loja'},{kana:'みち',romaji:'michi',meaning:'caminho'}],
  'む': [{kana:'むし',romaji:'mushi',meaning:'inseto'},{kana:'むね',romaji:'mune',meaning:'peito'}],
  'め': [{kana:'め',romaji:'me',meaning:'olho'},{kana:'まめ',romaji:'mame',meaning:'feijão'}],
  'も': [{kana:'もも',romaji:'momo',meaning:'pêssego'},{kana:'もの',romaji:'mono',meaning:'coisa'}],
  // Hiragana Linha Y
  'や': [{kana:'やま',romaji:'yama',meaning:'montanha'},{kana:'やさい',romaji:'yasai',meaning:'legumes'}],
  'ゆ': [{kana:'ゆき',romaji:'yuki',meaning:'neve'},{kana:'ゆめ',romaji:'yume',meaning:'sonho'}],
  'よ': [{kana:'よむ',romaji:'yomu',meaning:'ler'},{kana:'よこ',romaji:'yoko',meaning:'lado'}],
  // Hiragana Linha R
  'ら': [{kana:'さくら',romaji:'sakura',meaning:'cerejeira'},{kana:'そら',romaji:'sora',meaning:'céu'}],
  'り': [{kana:'とり',romaji:'tori',meaning:'pássaro'},{kana:'くすり',romaji:'kusuri',meaning:'remédio'}],
  'る': [{kana:'くる',romaji:'kuru',meaning:'vir'},{kana:'きる',romaji:'kiru',meaning:'vestir'}],
  'れ': [{kana:'これ',romaji:'kore',meaning:'isto'},{kana:'はれ',romaji:'hare',meaning:'tempo limpo'}],
  'ろ': [{kana:'しろ',romaji:'shiro',meaning:'branco'},{kana:'おふろ',romaji:'ofuro',meaning:'banho'}],
  // Hiragana Linha W / N
  'わ': [
    { kana: 'わたし', romaji: 'watashi', meaning: 'eu' },
    { kana: 'わに', romaji: 'wani', meaning: 'crocodilo' },
  ],
  'を': [
    { kana: 'ほんを', romaji: 'hon o', meaning: 'livro (objeto)' },
    { kana: 'かさを', romaji: 'kasa o', meaning: 'guarda-chuva (objeto)' },
  ],
  'ん': [
    { kana: 'ほん', romaji: 'hon', meaning: 'livro' },
    { kana: 'てんき', romaji: 'tenki', meaning: 'clima' },
  ],
};

const DAKUTEN_EXAMPLES: Record<string, CharacterExample> = {
  'が': { kana:'がくせい', romaji:'gakusei', meaning:'estudante' },
  'ぎ': { kana:'ぎんこう', romaji:'ginkou', meaning:'banco' },
  'ぐ': { kana:'でぐち', romaji:'deguchi', meaning:'saída' },
  'げ': { kana:'げんき', romaji:'genki', meaning:'bem, com energia' },
  'ご': { kana:'りんご', romaji:'ringo', meaning:'maçã' },
  'ざ': { kana:'かざり', romaji:'kazari', meaning:'enfeite' },
  'じ': { kana:'じかん', romaji:'jikan', meaning:'tempo' },
  'ず': { kana:'みず', romaji:'mizu', meaning:'água' },
  'ぜ': { kana:'かぜ', romaji:'kaze', meaning:'vento' },
  'ぞ': { kana:'ぞう', romaji:'zou', meaning:'elefante' },
  'だ': { kana:'くだもの', romaji:'kudamono', meaning:'fruta' },
  'ぢ': { kana:'はなぢ', romaji:'hanaji', meaning:'sangramento nasal' },
  'づ': { kana:'つづく', romaji:'tsuzuku', meaning:'continuar' },
  'で': { kana:'でんわ', romaji:'denwa', meaning:'telefone' },
  'ど': { kana:'どこ', romaji:'doko', meaning:'onde' },
  'ば': { kana:'かばん', romaji:'kaban', meaning:'bolsa' },
  'び': { kana:'たび', romaji:'tabi', meaning:'viagem' },
  'ぶ': { kana:'ぶた', romaji:'buta', meaning:'porco' },
  'べ': { kana:'たべる', romaji:'taberu', meaning:'comer' },
  'ぼ': { kana:'ぼうし', romaji:'boushi', meaning:'chapéu' },
  'ぱ': { kana:'ぱん', romaji:'pan', meaning:'pão' },
  'ぴ': { kana:'えんぴつ', romaji:'enpitsu', meaning:'lápis' },
  'ぷ': { kana:'ぷりん', romaji:'purin', meaning:'pudim' },
  'ぺ': { kana:'ぺん', romaji:'pen', meaning:'caneta' },
  'ぽ': { kana:'さんぽ', romaji:'sanpo', meaning:'passeio' },
};

export function getCharacterExamples(character: { japanese_character: string; romaji: string }): CharacterExample[] {
  if (CHARACTER_EXAMPLES[character.japanese_character]) {
    return CHARACTER_EXAMPLES[character.japanese_character];
  }
  const example = DAKUTEN_EXAMPLES[character.japanese_character];
  return example ? [example] : [];
}
