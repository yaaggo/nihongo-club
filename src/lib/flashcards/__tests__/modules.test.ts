import { describe, expect, it } from 'vitest';
import { WORDS_SEEN_STEP, filterWordsByModules, knowsModuleWords, sanitizeModuleSelection, type FlashModule } from '../modules';

const mod = (id: string, unlocked = true): FlashModule => ({ id, title: id, kana: 'あ', words: 3, unlocked });
const words = [
  { id: 'a1', moduleId: 'vogais' }, { id: 'a2', moduleId: 'vogais' },
  { id: 'k1', moduleId: 'linha-k' }, { id: 's1', moduleId: 'linha-s' },
];

describe('quando as palavras de um módulo entram nos flashcards', () => {
  it('ainda não: só ter visto a introdução ou feito outros níveis', () => {
    expect(knowsModuleWords(new Set(['learn', 'questions', 'writing', 'romaji']), ['learn', 'writing'])).toBe(false);
  });
  it('sim: ao chegar à prática com ajuda do nível Palavras, sem concluir o nível', () => {
    expect(knowsModuleWords(new Set(['learn']), ['learn', WORDS_SEEN_STEP])).toBe(true);
  });
  it('sim: quem já concluiu o nível Palavras (contas de antes da regra)', () => {
    expect(knowsModuleWords(new Set(['words']), [])).toBe(true);
  });
});

describe('filtro por módulos', () => {
  it('nada escolhido = todas as palavras', () => {
    expect(filterWordsByModules(words, []).map((w) => w.id)).toEqual(['a1', 'a2', 'k1', 's1']);
  });
  it('só as palavras dos módulos marcados', () => {
    expect(filterWordsByModules(words, ['linha-k']).map((w) => w.id)).toEqual(['k1']);
    expect(filterWordsByModules(words, ['vogais', 'linha-s']).map((w) => w.id)).toEqual(['a1', 'a2', 's1']);
  });
  it('se nenhum módulo marcado tem palavras, volta para todas (nunca rodada vazia)', () => {
    expect(filterWordsByModules(words, ['outro'])).toHaveLength(4);
  });
  it('a seleção salva descarta módulos bloqueados, inexistentes, repetidos e lixo', () => {
    const modules = [mod('vogais'), mod('linha-k'), mod('linha-s', false)];
    expect(sanitizeModuleSelection(['linha-k', 'linha-s', 'sumiu', 'linha-k', 3], modules)).toEqual(['linha-k']);
    expect(sanitizeModuleSelection('vogais', modules)).toEqual([]);
    expect(sanitizeModuleSelection(null, modules)).toEqual([]);
  });
});
