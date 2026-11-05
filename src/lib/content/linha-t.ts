import type { Module, Character, Word, Exercise, StageChallenge } from '@/types';
export const LINHA_T_MODULE: Module = { id:'hiragana-linha-t', stage_id:'hiragana', slug:'linha-t', title:'Linha T', description:'Consoante T com os sons especiais chi e tsu.', order_index:4, is_available:true };
export const LINHA_T_CHARACTERS: Character[] = [
  {id:'hiragana-ta',module_id:LINHA_T_MODULE.id,japanese_character:'た',romaji:'ta',stroke_count:4,order_index:1,pronunciation:'Som de ta, com a vogal curta e clara.',mnemonic:'Uma linha inclinada, um pequeno traço horizontal e duas curvas à direita.'},
  {id:'hiragana-chi',module_id:LINHA_T_MODULE.id,japanese_character:'ち',romaji:'chi',stroke_count:2,order_index:2,pronunciation:'Lê-se chi, com som próximo de tchi; não se lê ti.',mnemonic:'Um traço horizontal e uma linha que desce e faz uma volta para a direita.'},
  {id:'hiragana-tsu',module_id:LINHA_T_MODULE.id,japanese_character:'つ',romaji:'tsu',stroke_count:1,order_index:3,pronunciation:'Lê-se tsu, começando com t e s juntos, seguido de u curto.',mnemonic:'Uma única curva, como uma onda que sobe e desce para a esquerda.'},
  {id:'hiragana-te',module_id:LINHA_T_MODULE.id,japanese_character:'て',romaji:'te',stroke_count:1,order_index:4,pronunciation:'Som de te, com e claro, sem transformá-lo em tchi.',mnemonic:'Um traço começa na horizontal e termina numa curva voltada para a direita.'},
  {id:'hiragana-to',module_id:LINHA_T_MODULE.id,japanese_character:'と',romaji:'to',stroke_count:2,order_index:5,pronunciation:'Som de to, com a vogal o curta.',mnemonic:'Um pequeno traço inclinado encontra uma curva maior que se abre à direita.'},
];
export const LINHA_T_WORDS: Word[] = [
  ['tako','たこ','tako','polvo',['o polvo']], ['take','たけ','take','bambu',['o bambu']],
  ['taki','たき','taki','cachoeira',['cascata']],
  ['chichi','ちち','chichi','pai',['meu pai']], ['tsuki','つき','tsuki','lua',['a lua']],
  ['tsukue','つくえ','tsukue','mesa',['escrivaninha']], ['tsuchi','つち','tsuchi','terra',['solo']],
  ['te','て','te','mão',['a mão']],
  ['toki','とき','toki','tempo',['momento']], ['oto','おと','oto','som',['o som']],
  ['tokei','とけい','tokei','relógio',['o relógio']], ['ito','いと','ito','fio',['linha']],
  ['itai','いたい','itai','dolorido',['dolorida','dói']], ['takai','たかい','takai','caro',['cara']],
  ['chiisai','ちいさい','chiisai','pequeno',['pequena']],
].map(([id,kana,romaji,meaning,aliases]) => ({id:`word-t-${id}`,module_id:LINHA_T_MODULE.id,kana:kana as string,romaji:romaji as string,meaning:meaning as string,aliases:aliases as string[]}));
export const LINHA_T_EXERCISES: Exercise[] = [
  {id:'ex-hiragana-t-char-romaji',module_id:LINHA_T_MODULE.id,slug:'leitura-linha-t',title:'Leitura em Romaji (Linha T)',description:'Pratique a leitura e a audição dos caracteres da Linha T.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
  {id:'ex-hiragana-t-romaji-char',module_id:LINHA_T_MODULE.id,slug:'identificacao-linha-t',title:'Reconhecimento de Caracteres (Linha T)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
  {id:'ex-hiragana-t-words-speedrun',module_id:LINHA_T_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição do vocabulário acumulado.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
  {id:'ex-hiragana-t-final',module_id:LINHA_T_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com caracteres e palavras até a Linha T.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_T_CHALLENGE: StageChallenge = {id:'challenge-linha-t-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-t',title:'Modo Tempo — Linha T',description:'Responda em até 60 segundos com conteúdo até a Linha T. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
