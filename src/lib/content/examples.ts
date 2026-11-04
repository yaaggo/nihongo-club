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
  // Hiragana Linha T
  'た': [
    { kana: 'たいよう', romaji: 'taiyou', meaning: 'sol' },
    { kana: 'たけ', romaji: 'take', meaning: 'bambu' },
  ],
  'ち': [
    { kana: 'ちず', romaji: 'chizu', meaning: 'mapa' },
    { kana: 'ちから', romaji: 'chikara', meaning: 'força' },
  ],
  'つ': [
    { kana: 'つき', romaji: 'tsuki', meaning: 'lua' },
    { kana: 'つばさ', romaji: 'tsubasa', meaning: 'asa' },
  ],
  'て': [
    { kana: 'て', romaji: 'te', meaning: 'mão' },
    { kana: 'てがみ', romaji: 'tegami', meaning: 'carta' },
  ],
  'と': [
    { kana: 'とり', romaji: 'tori', meaning: 'pássaro' },
    { kana: 'ともだち', romaji: 'tomodachi', meaning: 'amigo' },
  ],
  // Hiragana Linha N
  'な': [
    { kana: 'なつ', romaji: 'natsu', meaning: 'verão' },
    { kana: 'なまえ', romaji: 'namae', meaning: 'nome' },
  ],
  'に': [
    { kana: 'にじ', romaji: 'niji', meaning: 'arco-íris' },
    { kana: 'にわ', romaji: 'niwa', meaning: 'jardim' },
  ],
  'ぬ': [
    { kana: 'ぬの', romaji: 'nuno', meaning: 'tecido' },
    { kana: 'ぬいぐるみ', romaji: 'nuigurumi', meaning: 'pelúcia' },
  ],
  'ね': [
    { kana: 'ねこ', romaji: 'neko', meaning: 'gato' },
    { kana: 'ねつ', romaji: 'netsu', meaning: 'febre' },
  ],
  'の': [
    { kana: 'のり', romaji: 'nori', meaning: 'alga' },
    { kana: 'のど', romaji: 'nodo', meaning: 'garganta' },
  ],
  // Hiragana Linha H
  'は': [
    { kana: 'はな', romaji: 'hana', meaning: 'flor' },
    { kana: 'はる', romaji: 'haru', meaning: 'primavera' },
  ],
  'ひ': [
    { kana: 'ひと', romaji: 'hito', meaning: 'pessoa' },
    { kana: 'ひかり', romaji: 'hikari', meaning: 'luz' },
  ],
  'ふ': [
    { kana: 'ふね', romaji: 'fune', meaning: 'barco' },
    { kana: 'ふゆ', romaji: 'fuyu', meaning: 'inverno' },
  ],
  'へ': [
    { kana: 'へや', romaji: 'heya', meaning: 'quarto' },
    { kana: 'へび', romaji: 'hebi', meaning: 'cobra' },
  ],
  'ほ': [
    { kana: 'ほし', romaji: 'hoshi', meaning: 'estrela' },
    { kana: 'ほん', romaji: 'hon', meaning: 'livro' },
  ],
  // Hiragana Linha M
  'ま': [
    { kana: 'まち', romaji: 'machi', meaning: 'cidade' },
    { kana: 'まつ', romaji: 'matsu', meaning: 'pinheiro' },
  ],
  'み': [
    { kana: 'みず', romaji: 'mizu', meaning: 'água' },
    { kana: 'みち', romaji: 'michi', meaning: 'caminho' },
  ],
  'む': [
    { kana: 'むし', romaji: 'mushi', meaning: 'inseto' },
    { kana: 'むら', romaji: 'mura', meaning: 'vila' },
  ],
  'め': [
    { kana: 'め', romaji: 'me', meaning: 'olho' },
    { kana: 'めがね', romaji: 'megane', meaning: 'óculos' },
  ],
  'も': [
    { kana: 'もり', romaji: 'mori', meaning: 'floresta' },
    { kana: 'もの', romaji: 'mono', meaning: 'coisa' },
  ],
  // Hiragana Linha Y
  'や': [
    { kana: 'やま', romaji: 'yama', meaning: 'montanha' },
    { kana: 'やすみ', romaji: 'yasumi', meaning: 'descanso' },
  ],
  'ゆ': [
    { kana: 'ゆき', romaji: 'yuki', meaning: 'neve' },
    { kana: 'ゆめ', romaji: 'yume', meaning: 'sonho' },
  ],
  'よ': [
    { kana: 'よる', romaji: 'yoru', meaning: 'noite' },
    { kana: 'よこ', romaji: 'yoko', meaning: 'lado' },
  ],
  // Hiragana Linha R
  'ら': [
    { kana: 'らいおん', romaji: 'raion', meaning: 'leão' },
    { kana: 'らくだ', romaji: 'rakuda', meaning: 'camelo' },
  ],
  'り': [
    { kana: 'りんご', romaji: 'ringo', meaning: 'maçã' },
    { kana: 'りす', romaji: 'risu', meaning: 'esquilo' },
  ],
  'る': [
    { kana: 'るす', romaji: 'rusu', meaning: 'ausência' },
    { kana: 'るび', romaji: 'rubi', meaning: 'rubi' },
  ],
  'れ': [
    { kana: 'れきし', romaji: 'rekishi', meaning: 'história' },
    { kana: 'れもん', romaji: 'remon', meaning: 'limão' },
  ],
  'ろ': [
    { kana: 'ろうそく', romaji: 'rousoku', meaning: 'vela' },
    { kana: 'ろく', romaji: 'roku', meaning: 'seis' },
  ],
  // Hiragana Linha W / N
  'わ': [
    { kana: 'わたし', romaji: 'watashi', meaning: 'eu' },
    { kana: 'わに', romaji: 'wani', meaning: 'crocodilo' },
  ],
  'を': [
    { kana: 'ほんを', romaji: 'hon o', meaning: 'livro (objeto)' },
    { kana: 'みずを', romaji: 'mizu o', meaning: 'água (objeto)' },
  ],
  'ん': [
    { kana: 'ほん', romaji: 'hon', meaning: 'livro' },
    { kana: 'てんき', romaji: 'tenki', meaning: 'clima' },
  ],
};

export function getCharacterExamples(character: { japanese_character: string; romaji: string }): [CharacterExample, CharacterExample] {
  if (CHARACTER_EXAMPLES[character.japanese_character]) {
    return CHARACTER_EXAMPLES[character.japanese_character];
  }
  return [
    { kana: character.japanese_character, romaji: character.romaji, meaning: `som ${character.romaji}` },
    { kana: character.japanese_character, romaji: character.romaji, meaning: `som ${character.romaji}` },
  ];
}
