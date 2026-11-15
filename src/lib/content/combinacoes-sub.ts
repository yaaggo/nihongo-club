import type { Character, Exercise, Module, StageChallenge } from '@/types';
import { COMBINACOES_CHARACTERS } from './combinacoes';
import { COMBO_GROUPS, comboSubModuleId, type ComboGroupId } from '@/lib/journey/combinacoes';
import type { JourneyStep } from '@/lib/journey/steps';

/** Submódulos de Combinações: um mapa completo por grupo de três sons, com limites menores que um módulo inteiro. */
export const COMBO_SUB_FINAL_QUESTIONS = 20;
export const COMBO_SUB_WORDS = 3;
export const COMBO_SUB_FIRST_ORDER = 19;

const find = (id: ComboGroupId) => COMBO_GROUPS.find(group => group.id === id)!;

export function comboSubModule(id: ComboGroupId): Module {
  const index = COMBO_GROUPS.findIndex(group => group.id === id);
  const group = COMBO_GROUPS[index];
  return {
    id: comboSubModuleId(id), stage_id: 'hiragana', slug: `combinacoes-${id}`,
    title: `Combinações — ${group.label}`,
    description: `${group.base} com ゃ, ゅ e ょ pequenos: ${group.romaji.replaceAll(' ', ', ')}.`,
    order_index: COMBO_SUB_FIRST_ORDER + index, is_available: true,
  };
}

export function comboSubCharacters(id: ComboGroupId): Character[] {
  const kana = find(id).kana.split(' ');
  return COMBINACOES_CHARACTERS.filter(character => kana.includes(character.japanese_character))
    .map((character, index) => ({ ...character, id: `${character.id}-sub`, module_id: comboSubModuleId(id), order_index: index + 1 }));
}

export function comboSubExercises(id: ComboGroupId): Exercise[] {
  const moduleId = comboSubModuleId(id);
  const label = find(id).label;
  return [
    { id: `${moduleId}-reading`, module_id: moduleId, slug: 'leitura', title: `Leitura em Romaji (${label})`, description: 'Pratique a leitura e a audição dos três sons.', exercise_type: 'char_to_romaji', question_count: 6, order_index: 1, is_available: true },
    { id: `${moduleId}-romaji`, module_id: moduleId, slug: 'romaji', title: `Reconhecimento de Caracteres (${label})`, description: 'Leia romaji e identifique as combinações.', exercise_type: 'romaji_to_char', question_count: 6, order_index: 2, is_available: true },
    { id: `${moduleId}-words`, module_id: moduleId, slug: 'palavras-contra-o-tempo', title: 'Palavras contra o tempo', description: 'Pratique o vocabulário com cronômetro.', exercise_type: 'word', question_count: 9, order_index: 3, is_available: true },
    { id: `${moduleId}-final`, module_id: moduleId, slug: 'desafio-final', title: 'Desafio final', description: `${COMBO_SUB_FINAL_QUESTIONS} questões progressivas.`, exercise_type: 'mixed', question_count: COMBO_SUB_FINAL_QUESTIONS, order_index: 4, is_available: true },
  ];
}

export function comboSubChallenge(id: ComboGroupId): StageChallenge {
  const label = find(id).label;
  return {
    id: `challenge-combinacoes-${id}-tempo`, stage_id: 'hiragana', slug: `modo-tempo-combinacoes-${id}`,
    title: `Modo Tempo — Combinações ${label}`,
    description: `Responda em até 60 segundos com o conteúdo até Combinações ${label}. O primeiro erro encerra a partida.`,
    max_errors: 1, time_limit_ms: 60000, is_available: true,
  };
}

export function comboSubJourney(id: ComboGroupId): JourneyStep[] {
  const moduleId = comboSubModuleId(id);
  return [
    { key: 'learn', number: 1, title: 'Introdução', description: 'Conheça as três combinações e seus sons.' },
    { key: 'questions', number: 2, title: 'Quiz', description: 'Pratique a leitura.', exerciseId: `${moduleId}-reading` },
    { key: 'writing', number: 3, title: 'Caligrafia', description: 'Pratique a escrita das combinações.' },
    { key: 'romaji', number: 4, title: 'Romaji', description: 'Identifique as combinações pela leitura.', exerciseId: `${moduleId}-romaji` },
    { key: 'words', number: 5, title: 'Palavras', description: 'Aprenda as três palavras deste grupo.' },
    { key: 'words_speedrun', number: 6, title: 'Velocidade', description: 'Pratique palavras contra o tempo.', exerciseId: `${moduleId}-words` },
    { key: 'summit', number: 7, title: 'Desafio final', description: `${COMBO_SUB_FINAL_QUESTIONS} questões progressivas.`, exerciseId: `${moduleId}-final` },
  ];
}

export const COMBO_SUB_MODULES: Module[] = COMBO_GROUPS.map(group => comboSubModule(group.id));
export const COMBO_SUB_CHARACTERS: Character[] = COMBO_GROUPS.flatMap(group => comboSubCharacters(group.id));
export const COMBO_SUB_EXERCISES: Exercise[] = COMBO_GROUPS.flatMap(group => comboSubExercises(group.id));
export const COMBO_SUB_CHALLENGES: StageChallenge[] = COMBO_GROUPS.map(group => comboSubChallenge(group.id));
