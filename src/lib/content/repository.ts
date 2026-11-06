import { cache } from 'react';
import crypto from 'crypto';
import { supabase } from '@/lib/db/client';
import * as defaults from './data';
import type { Module, Character, Word, Exercise } from '@/types';
import { learningTitle } from './presentation';
import { finalQuestionCount } from '@/lib/exercises/difficulty';
import { createTtlCache } from '@/lib/cache/ttl';

export type LearningContent = Pick<typeof defaults, 'STAGES' | 'MODULES' | 'CHARACTERS' | 'WORDS' | 'EXERCISES' | 'STAGE_CHALLENGES'>;
const local = structuredClone({ STAGES: defaults.STAGES, MODULES: defaults.MODULES, CHARACTERS: defaults.CHARACTERS,
  WORDS: defaults.WORDS, EXERCISES: defaults.EXERCISES, STAGE_CHALLENGES: defaults.STAGE_CHALLENGES });

async function loadContent(): Promise<LearningContent> {
  let content: LearningContent;
  if (!supabase) content = structuredClone(local);
  else {
    const { data, error } = await supabase.rpc('get_learning_content');
    if (error) throw new Error(`Falha ao carregar conteúdo: ${error.message}`);
    content = data as LearningContent;
  }
  return {
    ...content,
    STAGES: content.STAGES.map((s) => ({ ...s, title: learningTitle(s.title) })),
    MODULES: content.MODULES.map((m) => ({ ...m, title: learningTitle(m.title) })),
  };
}

// O conteúdo do curso (~170 KB) só muda por edição do admin ou migração, mas era baixado inteiro do banco a cada página.
// Em produção ele fica 30 s na memória do servidor (compartilhado entre requisições) e é descartado na hora em que este
// processo grava algo; em outras instâncias a edição aparece em até 30 s. Fora de produção e sem Supabase não há cache.
const SNAPSHOT_TTL_MS = 30_000;
// Congelado: quem tentar alterar o conteúdo compartilhado recebe um erro claro em vez de contaminar as demais requisições.
const deepFreeze = <V,>(value: V): V => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value as object).forEach(deepFreeze); }
  return value;
};
const snapshot = createTtlCache(async () => deepFreeze(await loadContent()), SNAPSHOT_TTL_MS);
const sharedSnapshot = process.env.NODE_ENV === 'production' && !!supabase;
// Deduplicado dentro da renderização; leitores recebem dados compartilhados e não podem alterá-los.
export const getContent = cache((): Promise<LearningContent> => sharedSnapshot ? snapshot.get() : loadContent());

type Entities = { modules: Module; characters: Character; words: Word; exercises: Exercise };
const keys = { modules: 'MODULES', characters: 'CHARACTERS', words: 'WORDS', exercises: 'EXERCISES' } as const;
const allowed = {
  modules: ['title', 'description', 'slug', 'stage_id', 'order_index', 'is_available'],
  characters: ['japanese_character', 'romaji', 'pronunciation', 'mnemonic', 'stroke_count', 'order_index', 'module_id'],
  words: ['kana', 'romaji', 'meaning', 'aliases', 'module_id', 'kanji', 'example'],
  exercises: ['title', 'description', 'exercise_type', 'question_count', 'order_index', 'is_available'],
} as const;

function validate(table: keyof Entities, row: Record<string, unknown>) {
  for (const [key, value] of Object.entries(row)) {
    if (key === 'is_available' && typeof value !== 'boolean') throw new Error('Disponibilidade inválida.');
    if (['order_index', 'question_count', 'stroke_count'].includes(key) &&
      (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 100)) throw new Error('Quantidade deve estar entre 1 e 100.');
    if (['title', 'slug', 'stage_id', 'module_id', 'japanese_character', 'romaji', 'kana', 'meaning'].includes(key) &&
      (typeof value !== 'string' || !value.trim() || value.length > 150)) throw new Error(`Campo inválido: ${key}.`);
    if (['description', 'pronunciation', 'mnemonic'].includes(key) && value !== null &&
      (typeof value !== 'string' || value.length > 2000)) throw new Error(`Campo inválido: ${key}.`);
    if (key === 'aliases' && (!Array.isArray(value) || value.length > 30 || value.some((v) => typeof v !== 'string' || v.length > 150))) throw new Error('Sinônimos inválidos.');
    if (key === 'kanji' && value !== null && (typeof value !== 'string' || value.length > 150)) throw new Error('Kanji inválido.');
    if (key === 'example' && value !== null) {
      if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Exemplo inválido.');
      const example = value as Record<string, unknown>;
      if (['japanese', 'romaji', 'translation', 'tip'].some((field) => typeof example[field] !== 'string' || !(example[field] as string).trim() || (example[field] as string).length > 1000) ||
        !Array.isArray(example.vocabulary) || example.vocabulary.length === 0 || example.vocabulary.length > 30 || example.vocabulary.some((entry: unknown) => !entry || typeof entry !== 'object' || typeof (entry as Record<string, unknown>).text !== 'string' || typeof (entry as Record<string, unknown>).meaning !== 'string' || !(entry as { text: string }).text.trim() || !(entry as { meaning: string }).meaning.trim())) throw new Error('Exemplo inválido.');
    }
    if (key === 'slug' && !/^[a-z0-9-]+$/.test(String(value))) throw new Error('Use letras minúsculas, números e hífens no slug.');
  }
  if (table === 'exercises' && row.exercise_type && !['char_to_romaji', 'romaji_to_char', 'mixed', 'word'].includes(String(row.exercise_type))) throw new Error('Tipo de exercício inválido.');
}

async function save<T extends keyof Entities>(table: T, id: string, input: Partial<Entities[T]>, create = false): Promise<Entities[T] | null> {
  try { return await saveRow(table, id, input, create); } finally { snapshot.invalidate(); }
}
async function saveRow<T extends keyof Entities>(table: T, id: string, input: Partial<Entities[T]>, create = false): Promise<Entities[T] | null> {
  const row = Object.fromEntries(Object.entries(input).filter(([key]) => (allowed[table] as readonly string[]).includes(key)));
  validate(table, row);
  const content = await getContent();
  if (table === 'exercises') {
    const existing = content.EXERCISES.find((exercise) => exercise.id === id);
    const type = row.exercise_type ?? existing?.exercise_type;
    const count = Number(row.question_count ?? existing?.question_count);
    if (type === 'mixed' && count > 56) throw new Error('O desafio final pode ter no máximo 56 questões.');
  }
  if (row.module_id && !content.MODULES.some((m) => m.id === row.module_id)) throw new Error('Módulo inexistente.');
  if (row.stage_id && !content.STAGES.some((s) => s.id === row.stage_id)) throw new Error('Etapa inexistente.');
  if (table === 'modules' && row.is_available) {
    const { getPersistedJourneyConfig } = await import('@/lib/journey/config');
    const config = await getPersistedJourneyConfig(id);
    if (!content.CHARACTERS.some((c) => c.module_id === id) || !content.WORDS.some((w) => w.module_id === id) || !config.steps.length ||
      config.steps.some((s) => s.exerciseId && !content.EXERCISES.some((e) => e.id === s.exerciseId && e.module_id === id && e.is_available))) {
      throw new Error('Complete os caracteres, exercícios e a jornada antes de publicar o módulo.');
    }
  }
  if (supabase) {
    const query = create ? supabase.from(table).insert({ ...row, id }) : supabase.from(table).update(row).eq('id', id);
    const { data, error } = await query.select().maybeSingle();
    if (error) throw new Error(`Não foi possível salvar: ${error.message}`);
    return data as Entities[T] | null;
  }
  const rows = local[keys[table]] as Entities[T][];
  const index = rows.findIndex((r) => r.id === id);
  if (create && index >= 0) throw new Error('Este identificador já existe.');
  if (!create && index < 0) return null;
  const updated = { ...(create ? {} : rows[index]), ...row, id } as Entities[T];
  if (create) rows.push(updated); else rows[index] = updated;
  return updated;
}

async function remove<T extends keyof Entities>(table: T, id: string): Promise<boolean> {
  try { return await removeRow(table, id); } finally { snapshot.invalidate(); }
}
async function removeRow<T extends keyof Entities>(table: T, id: string): Promise<boolean> {
  // Modules contain student history. Unpublish them instead of cascading deletes.
  if (table === 'modules') return Boolean(await save('modules', id, { is_available: false }));
  if (supabase) {
    const { data, error } = await supabase.from(table).delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    return Boolean(data?.length);
  }
  const rows = local[keys[table]];
  const index = rows.findIndex((r) => r.id === id);
  if (index < 0) return false;
  rows.splice(index, 1);
  return true;
}

export async function createModule(data: Omit<Module, 'id'>) {
  const id = `${data.stage_id}-${data.slug}`;
  if (id.length > 35) throw new Error('Use um slug mais curto (etapa e slug: até 35 caracteres).');
  validate('modules', data as unknown as Record<string, unknown>);
  const content = await getContent();
  if (!content.STAGES.some((s) => s.id === data.stage_id)) throw new Error('Etapa inexistente.');
  const moduleItem = { ...data, id, is_available: false };
  const { getJourneySteps } = await import('@/lib/journey/steps');
  const steps = getJourneySteps('hiragana-vogais').map((s) => ({ ...s,
    title: s.key === 'words' ? 'Palavras do módulo' : s.title,
    description: s.key === 'summit'
      ? `${finalQuestionCount(data.order_index)} questões de dificuldade crescente, priorizando conteúdo recente e vocabulário cotidiano.`
      : s.key === 'words' ? 'Pratique o vocabulário aprendido.' : s.description,
    exerciseId: s.exerciseId ? `ex-${id}-${s.key}` : undefined,
  }));
  const exercises = steps.filter((s) => s.exerciseId).map((s, i): Exercise => ({
    id: s.exerciseId!, module_id: id, slug: s.key, title: s.title, description: s.description,
    exercise_type: s.key === 'words_speedrun' ? 'word' : s.key === 'summit' ? 'mixed' : s.key === 'romaji' ? 'romaji_to_char' : 'char_to_romaji',
    question_count: s.key === 'summit' ? finalQuestionCount(data.order_index) : s.key === 'words_speedrun' ? 16 : 8, order_index: i + 1, is_available: true,
  }));
  if (supabase) {
    const { error } = await supabase.rpc('create_learning_module', { p_module: moduleItem, p_exercises: exercises, p_steps: steps });
    snapshot.invalidate();
    if (error) throw new Error(error.message);
  } else {
    await save('modules', id, moduleItem, true);
    local.EXERCISES.push(...exercises);
    const { savePersistedJourneyConfig } = await import('@/lib/journey/config');
    await savePersistedJourneyConfig(id, { steps, bonusCoords: [1318, 205] });
  }
  return moduleItem;
}
export const updateModule = (id: string, data: Partial<Module>) => save('modules', id, data);
export const deleteModule = (id: string) => remove('modules', id);
export const createCharacter = (data: Omit<Character, 'id'>) => save('characters', `${data.module_id}-${data.romaji}`, data, true);
export const updateCharacter = (id: string, data: Partial<Character>) => save('characters', id, data);
export const deleteCharacter = (id: string) => remove('characters', id);
export const createWord = (data: Omit<Word, 'id'>) => save('words', `word-${crypto.randomUUID()}`, data, true);
export const updateWord = (id: string, data: Partial<Word>) => save('words', id, data);
export const deleteWord = (id: string) => remove('words', id);
export const updateExercise = (id: string, data: Partial<Exercise>) => save('exercises', id, data);
