import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import words from './linha-h-words.json';
export const LINHA_H_MODULE: Module = {id:'hiragana-linha-h',stage_id:'hiragana',slug:'linha-h',title:'Linha H',description:'Consoante H, incluindo o som especial fu.',order_index:6,is_available:true};
export const LINHA_H_CHARACTERS: Character[] = [
 {id:'hiragana-ha',module_id:LINHA_H_MODULE.id,japanese_character:'は',romaji:'ha',stroke_count:3,order_index:1,pronunciation:'Som de ha, com ar suave; como partícula は se lê wa.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-hi',module_id:LINHA_H_MODULE.id,japanese_character:'ひ',romaji:'hi',stroke_count:1,order_index:2,pronunciation:'Som de hi, com ar suave antes de i.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-fu',module_id:LINHA_H_MODULE.id,japanese_character:'ふ',romaji:'fu',stroke_count:4,order_index:3,pronunciation:'Som de fu, soprado suavemente com os lábios relaxados.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-he',module_id:LINHA_H_MODULE.id,japanese_character:'へ',romaji:'he',stroke_count:1,order_index:4,pronunciation:'Som de he; como partícula へ se lê e.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
 {id:'hiragana-ho',module_id:LINHA_H_MODULE.id,japanese_character:'ほ',romaji:'ho',stroke_count:4,order_index:5,pronunciation:'Som de ho, com o curto.',mnemonic:'Observe o modelo e pratique os traços com calma.'},
];
export const LINHA_H_WORDS: Word[] = words;
export const LINHA_H_EXERCISES: Exercise[] = [
 {id:'ex-hiragana-h-char-romaji',module_id:LINHA_H_MODULE.id,slug:'leitura-linha-h',title:'Leitura em Romaji (Linha H)',description:'Pratique leitura e audição dos caracteres da Linha H.',exercise_type:'char_to_romaji',question_count:12,order_index:1,is_available:true},
 {id:'ex-hiragana-h-romaji-char',module_id:LINHA_H_MODULE.id,slug:'identificacao-linha-h',title:'Reconhecimento de Caracteres (Linha H)',description:'Leia romaji e identifique os caracteres aprendidos.',exercise_type:'romaji_to_char',question_count:12,order_index:2,is_available:true},
 {id:'ex-hiragana-h-words-speedrun',module_id:LINHA_H_MODULE.id,slug:'palavras-contra-o-tempo',title:'Palavras contra o tempo',description:'Leitura, significado, montagem e audição de palavras.',exercise_type:'word',question_count:24,order_index:3,is_available:true},
 {id:'ex-hiragana-h-final',module_id:LINHA_H_MODULE.id,slug:'desafio-final-progressivo',title:'Desafio final',description:'56 questões progressivas com conteúdo até a Linha H.',exercise_type:'mixed',question_count:56,order_index:4,is_available:true},
];
export const LINHA_H_CHALLENGE: StageChallenge = {id:'challenge-linha-h-tempo',stage_id:'hiragana',slug:'modo-tempo-linha-h',title:'Modo Tempo — Linha H',description:'Responda em até 60 segundos com conteúdo até a Linha H. O primeiro erro encerra a partida.',max_errors:1,time_limit_ms:60000,is_available:true};
