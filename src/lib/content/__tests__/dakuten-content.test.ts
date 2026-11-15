import { describe, expect, it } from 'vitest';
import { CHARACTERS, EXERCISES, MODULES, WORDS, STAGE_CHALLENGES } from '../data';
import { getJourneySteps } from '@/lib/journey/steps';
import { DAKUTEN_GROUPS, dakutenFamilyModuleId } from '@/lib/journey/dakuten';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { isChallengeUnlocked, isModuleUnlocked } from '@/lib/journey/service';
import { createUser, startExerciseAttempt, finishExerciseAttempt, storeStep } from '@/lib/db';

const ids = DAKUTEN_GROUPS.map(group => dakutenFamilyModuleId(group.id));
const previousFinals = ['ex-hiragana-vowels-final','ex-hiragana-k-final','ex-hiragana-s-final','ex-hiragana-t-final','ex-hiragana-n-final','ex-hiragana-h-final','ex-hiragana-m-final','ex-hiragana-y-final','ex-hiragana-r-final','ex-hiragana-wn-final',
  // Módulos de regra de leitura que vêm antes do Dakuten (15/11/2026).
  'ex-hiragana-vogais-longas-desafio-final','ex-hiragana-particulas-desafio-final'];

describe('Dakuten e Handakuten em submódulos', () => {
  it('publica cinco submódulos em sequência e oculta o módulo único antigo', () => {
    expect(MODULES.filter(m => ids.includes(m.id)).map(m => [m.id, m.order_index, m.is_available])).toEqual(ids.map((id, i) => [id, 13 + i, true]));
    expect(MODULES.find(m => m.id === 'hiragana-dakuten')).toMatchObject({ is_available: false, order_index: 99 });
    expect(EXERCISES.filter(e => e.module_id === 'hiragana-dakuten').every(e => !e.is_available)).toBe(true);
    expect(STAGE_CHALLENGES.find(c => c.id === 'challenge-dakuten-tempo')?.is_available).toBe(false);
  });

  it.each(DAKUTEN_GROUPS.map(g => [g.id, g]))('submódulo %s tem 5 caracteres, 7 palavras e jornada completa', (_id, group) => {
    const id = dakutenFamilyModuleId(group.id);
    expect(CHARACTERS.filter(c => c.module_id === id).map(c => c.japanese_character)).toEqual(group.kana.split(' '));
    expect(WORDS.filter(w => w.module_id === id)).toHaveLength(7);
    expect(EXERCISES.filter(e => e.module_id === id).map(e => e.question_count)).toEqual([8, 8, 16, 30]);
    expect(getJourneySteps(id).map(s => s.key)).toEqual(['learn', 'questions', 'writing', 'romaji', 'words', 'words_speedrun', 'summit']);
    expect(STAGE_CHALLENGES.find(c => c.id === `challenge-dakuten-${group.id}-tempo`)).toMatchObject({ is_available: true, time_limit_ms: 60000 });
  });

  it('gera o desafio final de 30 questões com conteúdo acumulado até a família', () => {
    for (const id of ids) {
      const questions = generateExerciseQuestions('mixed', 30, getCumulativeCharacters(id), getCumulativeWords(id), { profile: 'progressive', currentModuleId: id, modules: MODULES });
      expect(questions).toHaveLength(30);
    }
  });

  it('não oferece grafias indistinguíveis de ji/zu no mesmo áudio', () => {
    const id = dakutenFamilyModuleId('d');
    const questions = generateExerciseQuestions('mixed', 400, getCumulativeCharacters(id), getCumulativeWords(id), { currentModuleId: id, modules: MODULES });
    for (const q of questions.filter(q => q.kind === 'audio-choice-char' && ['じ', 'ぢ'].includes(q.correctAnswer))) expect(q.options.filter(v => v === 'じ' || v === 'ぢ')).toHaveLength(1);
    for (const q of questions.filter(q => q.kind === 'audio-choice-char' && ['ず', 'づ'].includes(q.correctAnswer))) expect(q.options.filter(v => v === 'ず' || v === 'づ')).toHaveLength(1);
  });

  it('exige os finais anteriores e libera cada família só após concluir a anterior', async () => {
    const user = await createUser('dakuten_family_test', 'hash', 'Aluno D');
    const finish = async (ex: string) => { const e = EXERCISES.find(x => x.id === ex)!; const a = await startExerciseAttempt(user.id, ex); await finishExerciseAttempt(a.id, user.id, e.question_count, 0); };
    expect(await isModuleUnlocked(user.id, ids[0])).toBe(false);
    for (const ex of previousFinals) await finish(ex);
    for (const [index, id] of ids.entries()) {
      expect(await isModuleUnlocked(user.id, id)).toBe(true);
      if (index < ids.length - 1) expect(await isModuleUnlocked(user.id, ids[index + 1])).toBe(false);
      const challenge = `challenge-dakuten-${DAKUTEN_GROUPS[index].id}-tempo`;
      expect(await isChallengeUnlocked(user.id, challenge)).toBe(false);
      for (const step of getJourneySteps(id)) { if (step.exerciseId) await finish(step.exerciseId); else await storeStep(user.id, id, step.key); }
      expect(await isChallengeUnlocked(user.id, challenge)).toBe(true);
    }
  });
});
