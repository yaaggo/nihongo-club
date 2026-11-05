import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-m-words.json';
export const LINHA_M_MODULE: Module = {id:'hiragana-linha-m',stage_id:'hiragana',slug:'linha-m',title:'Linha M',description:'Sons bilabiais suaves com M.',order_index:7,is_available:true};
export const LINHA_M_CHARACTERS: Character[] = [
 {id:'hiragana-ma',module_id:LINHA_M_MODULE.id,japanese_character:'ま',romaji:'ma',stroke_count:3,order_index:1,pronunciation:'Som de ma, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-mi',module_id:LINHA_M_MODULE.id,japanese_character:'み',romaji:'mi',stroke_count:2,order_index:2,pronunciation:'Som de mi, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-mu',module_id:LINHA_M_MODULE.id,japanese_character:'む',romaji:'mu',stroke_count:3,order_index:3,pronunciation:'Som de mu, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-me',module_id:LINHA_M_MODULE.id,japanese_character:'め',romaji:'me',stroke_count:2,order_index:4,pronunciation:'Som de me, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-mo',module_id:LINHA_M_MODULE.id,japanese_character:'も',romaji:'mo',stroke_count:3,order_index:5,pronunciation:'Som de mo, com a vogal curta.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
];
export const LINHA_M_WORDS: Word[] = words;
export const LINHA_M_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-m-char-romaji',module_id:LINHA_M_MODULE.id,slug:'leitura-linha-m',title:'Leitura em Romaji (Linha M)',description:'Pratique leitura e audição dos caracteres da Linha M.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-m-romaji-char',module_id:LINHA_M_MODULE.id,slug:'identificacao-linha-m',title:'Reconhecimento de Caracteres (Linha M)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-m-words-speedrun',module_id:LINHA_M_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-m-final',module_id:LINHA_M_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha M.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_M_CHALLENGE: StageChallenge = {id:'challenge-linha-m-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-m',title:'Modo Tempo — Linha M',description:'Responda em até 60 segundos com conteúdo até a Linha M. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
