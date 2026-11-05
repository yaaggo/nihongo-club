import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-n-words.json';
export const LINHA_N_MODULE: Module = {id:'hiragana-linha-n',stage_id:'hiragana',slug:'linha-n',title:'Linha N',description:'Consoante N combinada com as cinco vogais.',order_index:5,is_available:true};
export const LINHA_N_CHARACTERS: Character[] = [
 {id:'hiragana-na',module_id:LINHA_N_MODULE.id,japanese_character:'な',romaji:'na',stroke_count:4,order_index:1,pronunciation:'Som de na, com a vogal curta.',mnemonic:'Um traço cruza a linha inclinada; à direita, os traços terminam em uma volta.'},
 {id:'hiragana-ni',module_id:LINHA_N_MODULE.id,japanese_character:'に',romaji:'ni',stroke_count:3,order_index:2,pronunciation:'Som de ni, com i claro.',mnemonic:'Uma linha à esquerda acompanha dois traços curtos à direita.'},
 {id:'hiragana-nu',module_id:LINHA_N_MODULE.id,japanese_character:'ぬ',romaji:'nu',stroke_count:2,order_index:3,pronunciation:'Som de nu, com u curto.',mnemonic:'Duas linhas se cruzam; a segunda termina em um pequeno laço.'},
 {id:'hiragana-ne',module_id:LINHA_N_MODULE.id,japanese_character:'ね',romaji:'ne',stroke_count:2,order_index:4,pronunciation:'Som de ne, com e claro.',mnemonic:'Uma linha vertical e outra que atravessa e termina em um laço.'},
 {id:'hiragana-no',module_id:LINHA_N_MODULE.id,japanese_character:'の',romaji:'no',stroke_count:1,order_index:5,pronunciation:'Som de no, com o curto.',mnemonic:'Uma curva contínua dá uma volta em torno de si.'},
];
export const LINHA_N_WORDS: Word[] = words;
export const LINHA_N_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-n-char-romaji',module_id:LINHA_N_MODULE.id,slug:'leitura-linha-n',title:'Leitura em Romaji (Linha N)',description:'Pratique leitura e audição dos caracteres da Linha N.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-n-romaji-char',module_id:LINHA_N_MODULE.id,slug:'identificacao-linha-n',title:'Reconhecimento de Caracteres (Linha N)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-n-words-speedrun',module_id:LINHA_N_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-n-final',module_id:LINHA_N_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha N.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_N_CHALLENGE: StageChallenge = {id:'challenge-linha-n-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-n',title:'Modo Tempo — Linha N',description:'Responda em até 60 segundos com conteúdo até a Linha N. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
