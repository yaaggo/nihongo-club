import { describe, expect, it } from 'vitest';
import { EXERCISES, MODULES, WORDS } from '../data';
import { RULES, RULE_BUDGET, RULE_COMPLETION_RP, moduleSymbol, ruleFor } from '../regras';
import { getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { generateRuleQuestions, phoneticSpelling } from '@/lib/exercises/rules';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { QUESTION_DIFFICULTY } from '@/lib/exercises/difficulty';
import { getJourneySteps } from '@/lib/journey/steps';
import { stepRewardsFor } from '@/lib/journey/rewards';
import { breakdownWord } from '@/lib/words/tutorial';
import { isModuleUnlocked } from '@/lib/journey/service';
import { createUser, finishExerciseAttempt, startExerciseAttempt } from '@/lib/db';

const stripped = (text: string) => text.replace(/[\s。、]/g, '');

describe('módulos de regra de leitura', () => {
  it('entram na ordem certa: Vogais longas e Partículas antes do Dakuten, っ antes das Combinações', () => {
    const order = Object.fromEntries(MODULES.map((m) => [m.id, m.order_index]));
    expect(order['hiragana-linha-w-n']).toBe(10);
    expect([order['hiragana-vogais-longas'], order['hiragana-particulas']]).toEqual([11, 12]);
    expect(order['hiragana-dakuten-g']).toBe(13);
    expect(order['hiragana-dakuten-p']).toBe(17);
    expect(order['hiragana-sokuon']).toBe(18);
    expect(order['hiragana-combinacoes-ky']).toBe(19);
    const visible = MODULES.filter((m) => m.stage_id === 'hiragana' && m.is_available).map((m) => m.order_index).sort((a, b) => a - b);
    expect(visible).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
  });

  for (const rule of RULES) describe(rule.module.title, () => {
    const characters = getCumulativeCharacters(rule.module.id);
    const taught = new Set(characters.map((c) => c.japanese_character));

    it('usa só kana já ensinado nas palavras e nas grafias certas', () => {
      for (const word of rule.words) expect([...word.kana].filter((k) => !taught.has(k)), word.kana).toEqual([]);
      for (const item of rule.spellings) expect([...item.answer].filter((k) => !taught.has(k)), item.answer).toEqual([]);
    });

    it('tem palavras completas, com exemplo que contém a palavra e vocabulário que forma a frase', () => {
      expect(WORDS.filter((w) => w.module_id === rule.module.id)).toHaveLength(rule.words.length);
      for (const word of rule.words) {
        expect(word.example?.japanese).toContain(word.kana);
        expect(word.example!.vocabulary.map((v) => v.text).join('')).toBe(stripped(word.example!.japanese));
        // O tutorial de palavras monta o romaji pela soma dos kana (com っ dobrando a consoante e は final = wa).
        expect(breakdownWord(word, characters).map((p) => p.romaji).join('')).toBe(word.romaji);
      }
    });

    it('conta as batidas certas e as lacunas formam palavras ou frases reais', () => {
      for (const item of rule.beats) expect([...item.kana].length, item.kana).toBe(item.beats);
      const known = new Set([...WORDS.map((w) => w.kana), ...rule.sentences.map((s) => stripped(s.japanese)), ...rule.beats.map((b) => b.kana)]);
      for (const gap of rule.gaps) {
        expect(gap.options).toContain(gap.answer);
        const filled = stripped(gap.prompt.replace('＿', gap.answer));
        expect([...known].some((text) => text === filled || filled.endsWith(text) || filled.includes(text)), filled).toBe(true);
      }
      for (const s of rule.sentences) {
        expect(s.chunks.join('')).toBe(stripped(s.japanese));
        if (s.chunks.some((c) => ['は', 'へ', 'を'].includes(c))) expect(phoneticSpelling(s)).not.toBe(s.japanese);
      }
    });

    it('jornada curta: começa na Lição, termina no cume e vale 40 RP', () => {
      const steps = getJourneySteps(rule.module.id);
      expect(steps[0].key).toBe('learn');
      expect(steps.at(-1)!.key).toBe('summit');
      expect(steps.length).toBeLessThanOrEqual(5);
      expect(steps.some((s) => s.key === 'words_speedrun')).toBe(false);
      for (const step of steps) if (step.exerciseId) expect(EXERCISES.some((e) => e.id === step.exerciseId && e.module_id === rule.module.id)).toBe(true);
      const rewards = stepRewardsFor(rule.module.id);
      expect(steps.reduce((sum, s) => sum + rewards[s.key], 0) + RULE_COMPLETION_RP).toBe(RULE_BUDGET);
      expect(moduleSymbol(rule.module.id, [])).toBe(rule.symbol);
    });

    it('gera cada exercício com a quantidade certa e respostas válidas', () => {
      const words = getCumulativeWords(rule.module.id);
      for (const exercise of rule.exercises) {
        const questions = generateRuleQuestions(rule, exercise.slug, exercise.question_count, characters, words);
        expect(questions).toHaveLength(exercise.question_count);
        for (const q of questions) expect(isAnswerCorrect(q.format, q.correctAnswer, q.accepted), `${q.kind} ${q.prompt}`).toBe(true);
        for (let i = 1; i < questions.length; i++) expect(questions[i].id.split('_').slice(3).join('_')).not.toBe(questions[i - 1].id.split('_').slice(3).join('_'));
        if (exercise.slug === 'desafio-final') {
          const levels = questions.map((q) => QUESTION_DIFFICULTY[q.kind]);
          expect(levels).toEqual([...levels].sort());
          expect(new Set(levels).size).toBeGreaterThan(1);
        }
      }
    });
  });

  it('o っ fica fora das perguntas de caractere das Combinações, mas suas palavras continuam valendo', async () => {
    const { generateExerciseQuestions } = await import('@/lib/exercises/generator');
    const id = 'hiragana-combinacoes-py';
    const questions = generateExerciseQuestions('mixed', 40, getCumulativeCharacters(id), getCumulativeWords(id), { profile: 'progressive', currentModuleId: id, modules: MODULES });
    expect(questions.some((q) => q.kind.startsWith('char-') && q.prompt === 'っ')).toBe(false);
    expect(questions.some((q) => q.accepted.includes('pausa'))).toBe(false);
    expect(ruleFor('hiragana-linha-k')).toBeUndefined();
  });

  it('um tipo que o módulo não usa é recusado em vez de gerar uma pergunta sem resposta', () => {
    for (const rule of RULES) {
      const characters = getCumulativeCharacters(rule.module.id), words = getCumulativeWords(rule.module.id);
      expect(() => generateRuleQuestions(rule, 'desafio-final', 1, characters, words, 'romaji-tiles-chars'), rule.module.title).toThrow();
      expect(() => generateRuleQuestions(rule, 'desafio-final', 1, characters, words, 'char-choice-romaji'), rule.module.title).toThrow();
    }
  });

  it('a Partículas só abre depois de Vogais longas, e o Dakuten G só depois de Partículas', async () => {
    const user = await createUser('regras_ordem_test', 'hash', 'Aluno R');
    const finish = async (ex: string) => { const e = EXERCISES.find((x) => x.id === ex)!; const a = await startExerciseAttempt(user.id, ex); await finishExerciseAttempt(a.id, user.id, e.question_count, 0); };
    for (const ex of ['ex-hiragana-vowels-final', 'ex-hiragana-k-final', 'ex-hiragana-s-final', 'ex-hiragana-t-final', 'ex-hiragana-n-final', 'ex-hiragana-h-final', 'ex-hiragana-m-final', 'ex-hiragana-y-final', 'ex-hiragana-r-final', 'ex-hiragana-wn-final']) await finish(ex);
    expect(await isModuleUnlocked(user.id, 'hiragana-vogais-longas')).toBe(true);
    expect(await isModuleUnlocked(user.id, 'hiragana-particulas')).toBe(false);
    await finish('ex-hiragana-vogais-longas-desafio-final');
    expect(await isModuleUnlocked(user.id, 'hiragana-particulas')).toBe(true);
    expect(await isModuleUnlocked(user.id, 'hiragana-dakuten-g')).toBe(false);
    await finish('ex-hiragana-particulas-desafio-final');
    expect(await isModuleUnlocked(user.id, 'hiragana-dakuten-g')).toBe(true);
  });
});
