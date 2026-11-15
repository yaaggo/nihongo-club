import { describe, expect, it } from 'vitest';
import { CHARACTERS, EXERCISES, MODULES, WORDS, STAGE_CHALLENGES } from '../data';
import { COMBO_GROUPS, comboSubModuleId } from '@/lib/journey/combinacoes';
import { getJourneySteps } from '@/lib/journey/steps';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { isChallengeUnlocked, isModuleUnlocked } from '@/lib/journey/service';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';
import { breakdownWord } from '@/lib/words/tutorial';

const ids = COMBO_GROUPS.map(group => comboSubModuleId(group.id));
const previousFinals = ['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final','ex-hiragana-vogais-longas-desafio-final','ex-hiragana-particulas-desafio-final',
  'hiragana-dakuten-g-final','hiragana-dakuten-z-final','hiragana-dakuten-d-final','hiragana-dakuten-b-final','hiragana-dakuten-p-final','ex-hiragana-sokuon-desafio-final'];
/** Combinações de grupos posteriores ao índice informado. */
const later = (index: number) => COMBO_GROUPS.slice(index + 1).flatMap(group => group.kana.split(' '));

describe('Combinações em submódulos', () => {
  it('publica 11 submódulos em sequência (19 a 29) e oculta o módulo único antigo', () => {
    expect(MODULES.filter(m => ids.includes(m.id)).map(m => [m.id, m.order_index, m.is_available])).toEqual(ids.map((id, i) => [id, 19 + i, true]));
    expect(MODULES.find(m => m.id === 'hiragana-combinacoes')).toMatchObject({ is_available: false, order_index: 100 });
    expect(EXERCISES.filter(e => e.module_id === 'hiragana-combinacoes').every(e => !e.is_available)).toBe(true);
    expect(STAGE_CHALLENGES.find(c => c.id === 'challenge-combinacoes-tempo')?.is_available).toBe(false);
    expect(CHARACTERS.filter(c => c.module_id === 'hiragana-combinacoes')).toHaveLength(0);
  });

  it('cobre os 33 sons exatamente uma vez, três por submódulo', () => {
    const all = CHARACTERS.filter(c => ids.includes(c.module_id)).map(c => c.japanese_character);
    expect(all).toEqual(COMBO_GROUPS.flatMap(group => group.kana.split(' ')));
    expect(new Set(all).size).toBe(33);
  });

  describe.each(COMBO_GROUPS.map((group, index) => [group.id, group, index] as const))('submódulo %s', (_id, group, index) => {
    const id = comboSubModuleId(group.id);
    const words = WORDS.filter(w => w.module_id === id);

    it('tem 3 caracteres, 3 palavras completas e a jornada de sete etapas', () => {
      expect(CHARACTERS.filter(c => c.module_id === id).map(c => c.japanese_character)).toEqual(group.kana.split(' '));
      expect(words).toHaveLength(3);
      expect(EXERCISES.filter(e => e.module_id === id).map(e => e.question_count)).toEqual([6, 6, 9, 20]);
      expect(getJourneySteps(id).map(s => s.key)).toEqual(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']);
      expect(STAGE_CHALLENGES.find(c => c.id === `challenge-combinacoes-${group.id}-tempo`)).toMatchObject({ is_available: true, time_limit_ms: 60000 });
      for (const w of words) {
        expect(w.example?.japanese).toContain(w.kana);
        expect(w.example?.romaji && w.example.translation && w.example.tip).toBeTruthy();
        expect(w.example?.vocabulary.map(v => v.text).join('')).toBe(w.example?.japanese.replace(/[\s。、]/g, ''));
        expect(breakdownWord(w, CHARACTERS).map(p => p.romaji).join('')).toBe(w.romaji);
      }
    });

    it('pratica cada som do grupo em alguma palavra', () => {
      for (const kana of group.kana.split(' ')) expect(words.some(w => w.kana.includes(kana)), `${kana} sem palavra`).toBe(true);
    });

    it('não usa combinações de grupos posteriores', () => {
      for (const w of words) for (const kana of later(index)) {
        expect(w.kana, w.id).not.toContain(kana);
        expect(w.example?.japanese, w.id).not.toContain(kana);
      }
    });

    it('gera desafio final, palavras e leitura válidos com conteúdo acumulado', () => {
      const chars = getCumulativeCharacters(id), cumulative = getCumulativeWords(id);
      const options = { profile: 'progressive' as const, currentModuleId: id, modules: MODULES };
      expect(generateExerciseQuestions('mixed', 20, chars, cumulative, options)).toHaveLength(20);
      expect(generateExerciseQuestions('word', 9, chars, cumulative, options)).toHaveLength(9);
      for (const type of ['char_to_romaji', 'romaji_to_char', 'mixed', 'word'] as const) {
        for (const q of generateExerciseQuestions(type, 300, chars, cumulative, { currentModuleId: id, modules: MODULES })) {
          expect(q.format === 'connections' ? !!q.connections : q.accepted.length > 0).toBe(true);
          if (q.format === 'tiles') expect(q.options.length, `${q.id} ${q.correctAnswer}`).toBeGreaterThan(0);
          if (q.format === 'choice') expect(q.options).toContain(q.correctAnswer);
        }
      }
    });
  });

  it('exige os finais anteriores e libera cada submódulo só após concluir o anterior', async () => {
    const user = await createUser('combo_sub_test', 'hash', 'Aluno C');
    const finish = async (ex: string) => { const e = EXERCISES.find(x => x.id === ex)!; const a = await startExerciseAttempt(user.id, ex); await finishExerciseAttempt(a.id, user.id, e.question_count, 0); };
    expect(await isModuleUnlocked(user.id, ids[0])).toBe(false);
    for (const ex of previousFinals) await finish(ex);
    for (const [index, id] of ids.entries()) {
      expect(await isModuleUnlocked(user.id, id)).toBe(true);
      if (index < ids.length - 1) expect(await isModuleUnlocked(user.id, ids[index + 1])).toBe(false);
      const challenge = `challenge-combinacoes-${COMBO_GROUPS[index].id}-tempo`;
      expect(await isChallengeUnlocked(user.id, challenge)).toBe(false);
      for (const step of getJourneySteps(id)) { if (step.exerciseId) await finish(step.exerciseId); else await storeStep(user.id, id, step.key); }
      expect(await isChallengeUnlocked(user.id, challenge)).toBe(true);
    }
  });
});
