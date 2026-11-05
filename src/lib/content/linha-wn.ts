import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-wn-words.json';
export const LINHA_WN_MODULE: Module = {id:'hiragana-linha-w-n',stage_id:'hiragana',slug:'linha-w-n',title:'Linha W e N',description:'Aprenda わ, を e ん e seus usos.',order_index:10,is_available:true};
export const LINHA_WN_CHARACTERS: Character[] = [
 {id:'hiragana-wa',module_id:LINHA_WN_MODULE.id,japanese_character:'わ',romaji:'wa',stroke_count:2,order_index:1,pronunciation:'Som de wa.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-wo',module_id:LINHA_WN_MODULE.id,japanese_character:'を',romaji:'wo',stroke_count:3,order_index:2,pronunciation:'A partícula を se pronuncia o; wo distingue sua escrita da vogal お.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-n',module_id:LINHA_WN_MODULE.id,japanese_character:'ん',romaji:'n',stroke_count:1,order_index:3,pronunciation:'Som nasal n; não acrescente uma vogal.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
];
export const LINHA_WN_WORDS: Word[] = words;
export const LINHA_WN_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-wn-char-romaji',module_id:LINHA_WN_MODULE.id,slug:'leitura-linha-w-n',title:'Leitura em Romaji (Linha W e N)',description:'Pratique leitura e audição dos caracteres da Linha W e N.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-wn-romaji-char',module_id:LINHA_WN_MODULE.id,slug:'identificacao-linha-w-n',title:'Reconhecimento de Caracteres (Linha W e N)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-wn-words-speedrun',module_id:LINHA_WN_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-wn-final',module_id:LINHA_WN_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha W e N.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_WN_CHALLENGE: StageChallenge = {id:'challenge-linha-w-n-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-w-n',title:'Modo Tempo — Linha W e N',description:'Responda em até 60 segundos com conteúdo até a Linha W e N. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
