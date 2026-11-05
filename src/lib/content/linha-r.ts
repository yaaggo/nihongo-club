import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-r-words.json';
export const LINHA_R_MODULE: Module = {id:'hiragana-linha-r',stage_id:'hiragana',slug:'linha-r',title:'Linha R',description:'Sons da linha R japonesa.',order_index:9,is_available:true};
export const LINHA_R_CHARACTERS: Character[] = [
 {id:'hiragana-ra',module_id:LINHA_R_MODULE.id,japanese_character:'ら',romaji:'ra',stroke_count:2,order_index:1,pronunciation:'Som de ra, com um toque leve da língua.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-ri',module_id:LINHA_R_MODULE.id,japanese_character:'り',romaji:'ri',stroke_count:2,order_index:2,pronunciation:'Som de ri, com um toque leve da língua.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-ru',module_id:LINHA_R_MODULE.id,japanese_character:'る',romaji:'ru',stroke_count:1,order_index:3,pronunciation:'Som de ru, com um toque leve da língua.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-re',module_id:LINHA_R_MODULE.id,japanese_character:'れ',romaji:'re',stroke_count:2,order_index:4,pronunciation:'Som de re, com um toque leve da língua.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-ro',module_id:LINHA_R_MODULE.id,japanese_character:'ろ',romaji:'ro',stroke_count:1,order_index:5,pronunciation:'Som de ro, com um toque leve da língua.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
];
export const LINHA_R_WORDS: Word[] = words;
export const LINHA_R_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-r-char-romaji',module_id:LINHA_R_MODULE.id,slug:'leitura-linha-r',title:'Leitura em Romaji (Linha R)',description:'Pratique leitura e audição dos caracteres da Linha R.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-r-romaji-char',module_id:LINHA_R_MODULE.id,slug:'identificacao-linha-r',title:'Reconhecimento de Caracteres (Linha R)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-r-words-speedrun',module_id:LINHA_R_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-r-final',module_id:LINHA_R_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha R.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_R_CHALLENGE: StageChallenge = {id:'challenge-linha-r-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-r',title:'Modo Tempo — Linha R',description:'Responda em até 60 segundos com conteúdo até a Linha R. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
