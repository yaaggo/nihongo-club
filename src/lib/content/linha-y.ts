import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-y-words.json';
export const LINHA_Y_MODULE: Module = {id:'hiragana-linha-y',stage_id:'hiragana',slug:'linha-y',title:'Linha Y',description:'Semivogais combinadas com a, u e o.',order_index:8,is_available:true};
export const LINHA_Y_CHARACTERS: Character[] = [
 {id:'hiragana-ya',module_id:LINHA_Y_MODULE.id,japanese_character:'や',romaji:'ya',stroke_count:3,order_index:1,pronunciation:'Som de ya, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-yu',module_id:LINHA_Y_MODULE.id,japanese_character:'ゆ',romaji:'yu',stroke_count:2,order_index:2,pronunciation:'Som de yu, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-yo',module_id:LINHA_Y_MODULE.id,japanese_character:'よ',romaji:'yo',stroke_count:2,order_index:3,pronunciation:'Som de yo, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
];
export const LINHA_Y_WORDS: Word[] = words;
export const LINHA_Y_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-y-char-romaji',module_id:LINHA_Y_MODULE.id,slug:'leitura-linha-y',title:'Leitura em Romaji (Linha Y)',description:'Pratique leitura e audição dos caracteres da Linha Y.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-y-romaji-char',module_id:LINHA_Y_MODULE.id,slug:'identificacao-linha-y',title:'Reconhecimento de Caracteres (Linha Y)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-y-words-speedrun',module_id:LINHA_Y_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-y-final',module_id:LINHA_Y_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha Y.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_Y_CHALLENGE: StageChallenge = {id:'challenge-linha-y-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-y',title:'Modo Tempo — Linha Y',description:'Responda em até 60 segundos com conteúdo até a Linha Y. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
