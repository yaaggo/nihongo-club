import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './combinacoes-words.json';
export const COMBINACOES_MODULE: Module = {id:'hiragana-combinacoes',stage_id:'hiragana',slug:'combinacoes',title:'Combinações',description:'Sons contraídos com ゃ, ゅ e ょ pequenos.',order_index:12,is_available:true};
const SMALL_KANA: Record<string, string> = { 'ゃ': 'ya', 'ゅ': 'yu', 'ょ': 'yo' };
const BASE_ROMAJI: Record<string, string> = { 'き': 'ki', 'し': 'shi', 'ち': 'chi', 'に': 'ni', 'ひ': 'hi', 'み': 'mi', 'り': 'ri', 'ぎ': 'gi', 'じ': 'ji', 'び': 'bi', 'ぴ': 'pi' };
/** Dica de memorização de cada combinação: o par se lê numa batida só, e o kana pequeno vai menor, ao lado, na linha. */
export function comboMnemonic(kana: string, romaji: string): string {
  const [base, small] = [...kana];
  const b = BASE_ROMAJI[base], s = SMALL_KANA[small];
  return `${base} + ${small} pequeno = ${kana} (${romaji}), numa batida só, não "${b}-${s}". Escreva o ${base} e depois o ${small}, menor e à direita.`;
}
const RAW_COMBINACOES_CHARACTERS: Character[] = [
 {id:'hiragana-kya',module_id:COMBINACOES_MODULE.id,japanese_character:'きゃ',romaji:'kya',stroke_count:7,order_index:1,pronunciation:'A combinação kya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-kyu',module_id:COMBINACOES_MODULE.id,japanese_character:'きゅ',romaji:'kyu',stroke_count:6,order_index:2,pronunciation:'A combinação kyu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-kyo',module_id:COMBINACOES_MODULE.id,japanese_character:'きょ',romaji:'kyo',stroke_count:6,order_index:3,pronunciation:'A combinação kyo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-sha',module_id:COMBINACOES_MODULE.id,japanese_character:'しゃ',romaji:'sha',stroke_count:4,order_index:4,pronunciation:'A combinação sha representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-shu',module_id:COMBINACOES_MODULE.id,japanese_character:'しゅ',romaji:'shu',stroke_count:3,order_index:5,pronunciation:'A combinação shu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-sho',module_id:COMBINACOES_MODULE.id,japanese_character:'しょ',romaji:'sho',stroke_count:3,order_index:6,pronunciation:'A combinação sho representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-cha',module_id:COMBINACOES_MODULE.id,japanese_character:'ちゃ',romaji:'cha',stroke_count:5,order_index:7,pronunciation:'A combinação cha representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-chu',module_id:COMBINACOES_MODULE.id,japanese_character:'ちゅ',romaji:'chu',stroke_count:4,order_index:8,pronunciation:'A combinação chu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-cho',module_id:COMBINACOES_MODULE.id,japanese_character:'ちょ',romaji:'cho',stroke_count:4,order_index:9,pronunciation:'A combinação cho representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-nya',module_id:COMBINACOES_MODULE.id,japanese_character:'にゃ',romaji:'nya',stroke_count:6,order_index:10,pronunciation:'A combinação nya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-nyu',module_id:COMBINACOES_MODULE.id,japanese_character:'にゅ',romaji:'nyu',stroke_count:5,order_index:11,pronunciation:'A combinação nyu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-nyo',module_id:COMBINACOES_MODULE.id,japanese_character:'にょ',romaji:'nyo',stroke_count:5,order_index:12,pronunciation:'A combinação nyo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-hya',module_id:COMBINACOES_MODULE.id,japanese_character:'ひゃ',romaji:'hya',stroke_count:4,order_index:13,pronunciation:'A combinação hya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-hyu',module_id:COMBINACOES_MODULE.id,japanese_character:'ひゅ',romaji:'hyu',stroke_count:3,order_index:14,pronunciation:'A combinação hyu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-hyo',module_id:COMBINACOES_MODULE.id,japanese_character:'ひょ',romaji:'hyo',stroke_count:3,order_index:15,pronunciation:'A combinação hyo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-mya',module_id:COMBINACOES_MODULE.id,japanese_character:'みゃ',romaji:'mya',stroke_count:5,order_index:16,pronunciation:'A combinação mya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-myu',module_id:COMBINACOES_MODULE.id,japanese_character:'みゅ',romaji:'myu',stroke_count:4,order_index:17,pronunciation:'A combinação myu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-myo',module_id:COMBINACOES_MODULE.id,japanese_character:'みょ',romaji:'myo',stroke_count:4,order_index:18,pronunciation:'A combinação myo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-rya',module_id:COMBINACOES_MODULE.id,japanese_character:'りゃ',romaji:'rya',stroke_count:5,order_index:19,pronunciation:'A combinação rya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-ryu',module_id:COMBINACOES_MODULE.id,japanese_character:'りゅ',romaji:'ryu',stroke_count:4,order_index:20,pronunciation:'A combinação ryu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-ryo',module_id:COMBINACOES_MODULE.id,japanese_character:'りょ',romaji:'ryo',stroke_count:4,order_index:21,pronunciation:'A combinação ryo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-gya',module_id:COMBINACOES_MODULE.id,japanese_character:'ぎゃ',romaji:'gya',stroke_count:9,order_index:22,pronunciation:'A combinação gya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-gyu',module_id:COMBINACOES_MODULE.id,japanese_character:'ぎゅ',romaji:'gyu',stroke_count:8,order_index:23,pronunciation:'A combinação gyu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-gyo',module_id:COMBINACOES_MODULE.id,japanese_character:'ぎょ',romaji:'gyo',stroke_count:8,order_index:24,pronunciation:'A combinação gyo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-ja',module_id:COMBINACOES_MODULE.id,japanese_character:'じゃ',romaji:'ja',stroke_count:6,order_index:25,pronunciation:'A combinação ja representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-ju',module_id:COMBINACOES_MODULE.id,japanese_character:'じゅ',romaji:'ju',stroke_count:5,order_index:26,pronunciation:'A combinação ju representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-jo',module_id:COMBINACOES_MODULE.id,japanese_character:'じょ',romaji:'jo',stroke_count:5,order_index:27,pronunciation:'A combinação jo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-bya',module_id:COMBINACOES_MODULE.id,japanese_character:'びゃ',romaji:'bya',stroke_count:6,order_index:28,pronunciation:'A combinação bya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-byu',module_id:COMBINACOES_MODULE.id,japanese_character:'びゅ',romaji:'byu',stroke_count:5,order_index:29,pronunciation:'A combinação byu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-byo',module_id:COMBINACOES_MODULE.id,japanese_character:'びょ',romaji:'byo',stroke_count:5,order_index:30,pronunciation:'A combinação byo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-pya',module_id:COMBINACOES_MODULE.id,japanese_character:'ぴゃ',romaji:'pya',stroke_count:5,order_index:31,pronunciation:'A combinação pya representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-pyu',module_id:COMBINACOES_MODULE.id,japanese_character:'ぴゅ',romaji:'pyu',stroke_count:4,order_index:32,pronunciation:'A combinação pyu representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
 {id:'hiragana-pyo',module_id:COMBINACOES_MODULE.id,japanese_character:'ぴょ',romaji:'pyo',stroke_count:4,order_index:33,pronunciation:'A combinação pyo representa um único som.',mnemonic:'Escreva o primeiro kana e acrescente o kana pequeno.'},
];
export const COMBINACOES_CHARACTERS: Character[] = RAW_COMBINACOES_CHARACTERS.map(character => ({
  ...character,
  pronunciation: `${character.romaji} é um único som, numa só batida.`,
  mnemonic: comboMnemonic(character.japanese_character, character.romaji),
}));
export const COMBINACOES_WORDS: Word[] = words;
export const COMBINACOES_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-combo-char-romaji',module_id:COMBINACOES_MODULE.id,slug:'leitura-combinacoes',title:'Leitura em Romaji (Combinações)',description:'Pratique leitura e audição dos caracteres das Combinações.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-combo-romaji-char',module_id:COMBINACOES_MODULE.id,slug:'identificacao-combinacoes',title:'Reconhecimento de Caracteres (Combinações)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-combo-words-speedrun',module_id:COMBINACOES_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-combo-final',module_id:COMBINACOES_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até Combinações.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const COMBINACOES_CHALLENGE: StageChallenge = {id:'challenge-combinacoes-tempo',stage_id:'hiragana',slug:'modo-tempo-combinacoes',title:'Modo Tempo — Combinações',description:'Responda em até 60 segundos com conteúdo até Combinações. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};

