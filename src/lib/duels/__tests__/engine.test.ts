// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as content from '@/lib/content/data';
import { generateExerciseQuestions } from '@/lib/exercises/generator';
import { applyCommand, reconcile, snapshot, type DuelActor } from '../engine';
import { DUEL, type DuelStore, type DuelCommand, type DuelMatch } from '../types';
import { makeQuestions, publicQuestion, questionIdentity, scoreAnswer, statsFor } from '../rules';

const a: DuelActor = { id: 'a', name: 'A', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-s'] };
const b: DuelActor = { id: 'b', name: 'B', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k'] };
const tab = (actor: DuelActor) => `tab-${actor.id}-12345678`;
function command(s: DuelStore, actor: DuelActor, action: DuelCommand['action'], now: number, extra = {}) {
  applyCommand(s, actor, { action, tab: tab(actor), ...extra } as DuelCommand, now, content);
}
function match() {
  const s: DuelStore = { queue: [], matches: [] };
  command(s, a, 'join', 1000); command(s, b, 'join', 1100);
  const m = s.matches[0] as DuelMatch;
  command(s, a, 'ready', 1200, { matchId: m.id }); command(s, b, 'ready', 1200, { matchId: m.id });
  return { s, m, start: m.rounds[0].startsAt };
}
function answer(s: DuelStore, actor: DuelActor, correct: boolean, now: number, requestId = crypto.randomUUID()) {
  const m = s.matches[0] as DuelMatch, r = m.rounds.at(-1)!, index = m.players.findIndex(p => p.id === actor.id), q = r.questions[r.answers[index].length];
  const extra = { matchId: m.id, round: r.number, questionId: q.id, requestId, value: correct ? q.correctAnswer : '__wrong__' };
  command(s, actor, 'answer', now, extra);
  return extra;
}
function present(s: DuelStore, now: number) { s.matches[0].players.forEach(p => { p.seenAt = now; }); }

describe('duel scoring and private questions', () => {
  it('rewards speed: 270 at once, linear down to 200 after six seconds, and zero when wrong', () => {
    expect([0, 3000, 6000, 20000].map(t => scoreAnswer(true, t))).toEqual([270, 235, 200, 200]);
    expect(scoreAnswer(false, 0)).toBe(0);
    expect(scoreAnswer(true, -100)).toBe(270);
    // Speed matters, but acertar continua valendo mais: duas respostas ultra-rápidas perdem para três lentas.
    expect(2 * 270).toBeLessThan(3 * 200);
    expect(scoreAnswer(true, 0) - scoreAnswer(true, 2000)).toBeGreaterThanOrEqual(20);
  });
  it('applies growing pressure only after the fourth round', () => {
    const rounds = [1, 2, 3, 4, 5, 6, 8].map(n => 1 + DUEL.pressure * Math.max(0, n - DUEL.pressureAfter));
    expect(rounds).toEqual([1, 1, 1, 1, 1.25, 1.5, 2]);
  });
  it('generates distinct questions from the exact intersection, without cumulative module leakage', () => {
    for (let i = 0; i < 15; i++) {
      const questions = makeQuestions(content, ['hiragana-vogais']);
      expect(questions).toHaveLength(5);
      expect(new Set(questions.map(questionIdentity)).size).toBe(5);
      questions.forEach(q => {
        const publicText = JSON.stringify([q.prompt, q.options, q.audioPrompt, q.connections?.tiles]);
        expect(publicText).not.toMatch(/[かきくけこさしすせそ]/);
      });
    }
  });
  it('ignores generated IDs and option ordering when detecting duplicate questions', () => {
    const q = makeQuestions(content, ['hiragana-vogais'])[0];
    expect(questionIdentity({ ...q, id: 'new-id', options: [...q.options].reverse(), connections: q.connections ? { ...q.connections, tiles: [...q.connections.tiles].reverse() } : undefined })).toBe(questionIdentity(q));
    expect(questionIdentity({ ...q, kind: q.kind === 'char-choice-romaji' ? 'char-type-romaji' : 'char-choice-romaji' })).not.toBe(questionIdentity(q));
  });
  it('never exposes accepted answers or offline verifiers, including connection hashes', () => {
    const bank = generateExerciseQuestions('mixed', 36, content.CHARACTERS.filter(c => c.module_id === 'hiragana-vogais'), content.WORDS.filter(w => w.module_id === 'hiragana-vogais'));
    expect(bank.some(q => q.connections)).toBe(true);
    bank.forEach(q => {
      const publicQ = publicQuestion(q);
      expect(publicQ).not.toHaveProperty('accepted'); expect(publicQ).not.toHaveProperty('correctAnswer'); expect(publicQ).not.toHaveProperty('acceptedHashes');
      if (publicQ.connections) expect(publicQ.connections.pairHashes).toEqual([]);
    });
  });
});

describe('rapidez justa', () => {
  it('o tempo da resposta é o da chegada ao servidor, não o da gravação refeita depois de uma colisão', () => {
    const { s, start } = match();
    const m = s.matches[0] as DuelMatch, r = m.rounds[0], index = m.players.findIndex(p => p.id === a.id), q = r.questions[0];
    // chegou 500 ms após a largada, mas colisões só deixaram gravar 3 s depois
    applyCommand(s, a, { action: 'answer', tab: tab(a), matchId: m.id, round: 1, questionId: q.id, requestId: crypto.randomUUID(), value: q.correctAnswer } as DuelCommand, start + 3000, content, start + 500);
    expect(r.answers[index][0].elapsedMs).toBe(500);
    expect(r.answers[index][0].points).toBe(scoreAnswer(true, 500));
  });
  it('a consulta periódica só renova a presença a cada ~2 s (não grava a cada consulta)', () => {
    const { s, start } = match();
    const m = s.matches[0] as DuelMatch, p = m.players.find(x => x.id === a.id)!;
    command(s, a, 'sync', start + 100);
    const seen = p.seenAt;
    command(s, a, 'sync', start + 600);
    expect(p.seenAt).toBe(seen);
    command(s, a, 'sync', start + 100 + DUEL.heartbeatMs);
    expect(p.seenAt).toBe(start + 100 + DUEL.heartbeatMs);
  });
});

describe('authoritative duel lifecycle', () => {
  it('rejects ineligible players, forms exactly one match and freezes the intersection', () => {
    const s: DuelStore = { queue: [], matches: [] };
    expect(() => command(s, { ...a, modules: [] }, 'join', 1000)).toThrow(/primeiro módulo/);
    command(s, a, 'join', 1000); command(s, a, 'join', 1001); expect(s.queue).toHaveLength(1);
    command(s, b, 'join', 1002); command(s, a, 'join', 1003);
    expect(s.matches).toHaveLength(1); expect(s.queue).toHaveLength(0); expect(s.matches[0].modules).toEqual(['hiragana-vogais']);
  });
  it('cancels a search but does not surrender a match when matching wins the cancellation race', () => {
    const s: DuelStore = { queue: [], matches: [] };
    command(s, a, 'join', 1000);
    expect(() => applyCommand(s, a, { action: 'cancel', tab: 'secondary-tab' }, 1001, content)).toThrow(/outra aba/);
    command(s, a, 'cancel', 1001); expect(s.queue).toHaveLength(0);
    command(s, a, 'join', 1002); command(s, b, 'join', 1003); command(s, a, 'cancel', 1004);
    expect(s.matches[0].phase).toBe('preparing');
  });
  it('starts both players at a shared future instant and rejects early, reordered and late submissions', () => {
    const { s, m, start } = match();
    expect(m.rounds[0].availableAt).toEqual([start, start]);
    expect(() => answer(s, a, true, start - 1)).toThrow(/aceitando/);
    expect(snapshot(s, a.id, tab(a), start - 1, 1, true).match?.question).toBeNull();
    expect(() => command(s, a, 'answer', start, { matchId: m.id, round: 1, questionId: m.rounds[0].questions[1].id, requestId: 'request-reordered', value: 'a' })).toThrow(/atual/);
    const deadline = m.rounds[0].deadlineAt; present(s, deadline);
    expect(() => answer(s, a, true, deadline)).toThrow(/aceitando/);
  });
  it('sends identical question configuration to both clients and hides all partial statistics', () => {
    const { s, start } = match();
    const x = snapshot(s, a.id, tab(a), start, 1, true).match!, y = snapshot(s, b.id, tab(b), start, 1, true).match!;
    expect(x.question).toEqual(y.question); expect(x.stats).toEqual([]); expect(y.stats).toEqual([]);
    expect(snapshot(s, 'outsider', 'tab-outsider', start, 1, true).match).toBeNull();
  });
  it('accepts an answer once, returns duplicates idempotently and rejects replacement answers', () => {
    const { s, m, start } = match();
    const extra = answer(s, a, true, start + 1000);
    const index = m.players.findIndex(p => p.id === a.id);
    expect(m.rounds[0].answers[index][0].elapsedMs).toBe(1000);
    command(s, a, 'answer', start + 2000, extra);
    expect(m.rounds[0].answers[index]).toHaveLength(1);
    expect(() => command(s, a, 'answer', start + 2001, { ...extra, value: '__changed__' })).toThrow(/já foi respondida/);
    expect(m.rounds[0].availableAt[index]).toBe(start + 1000);
  });
  it('resolves early exactly once, applies 1x then 1.5x and does not reset on a defeat', () => {
    const { s, m, start } = match();
    for (let i = 0; i < 5; i++) { answer(s, a, i === 0, start + i * 100); answer(s, b, false, start + i * 100); }
    const first = m.rounds[0].result!; const ai = m.players.findIndex(p => p.id === a.id);
    expect(first.multiplier).toBe(1); expect(first.damage).toBe(270); expect(m.players[ai].wins).toBe(1);
    reconcile(s, start + 500, content); expect(m.players[ai].wins).toBe(1);
    const next = first.at + DUEL.resultMs; present(s, next); reconcile(s, next, content);
    const secondStart = m.rounds[1].startsAt;
    for (let i = 0; i < 5; i++) { answer(s, a, i === 0, secondStart + i * 100); answer(s, b, false, secondStart + i * 100); }
    expect(m.rounds[1].result?.multiplier).toBe(1.5); expect(m.rounds[1].result?.damage).toBe(405);
    const third = m.rounds[1].result!.at + DUEL.resultMs; present(s, third); reconcile(s, third, content);
    const thirdStart = m.rounds[2].startsAt;
    for (let i = 0; i < 5; i++) { answer(s, a, false, thirdStart + i * 100); answer(s, b, i === 0, thirdStart + i * 100); }
    expect(m.players[ai].wins).toBe(2); expect(m.rounds[2].result?.multiplier).toBe(1);
  });
  it('expires incomplete rounds without timers and preserves HP/multipliers on ties', () => {
    const { s, m } = match(); const deadline = m.rounds[0].deadlineAt; present(s, deadline);
    reconcile(s, deadline, content); reconcile(s, deadline + 50, content);
    expect(m.rounds[0].result?.scores).toEqual([0, 0]); expect(m.players.map(p => p.hp)).toEqual([1000, 1000]); expect(m.players.map(p => p.wins)).toEqual([0, 0]);
  });
  it('clamps lethal damage, persists its winner over disconnect/surrender and counts only effective damage', () => {
    const { s, m, start } = match();
    for (let i = 0; i < 5; i++) { answer(s, a, true, start + i * 100); answer(s, b, false, start + i * 100); }
    const result = m.rounds[0].result!;
    expect(result.damage).toBeGreaterThan(1000); expect(result.effective).toBe(1000); expect(Math.min(...result.hpAfter)).toBe(0);
    command(s, a, 'leave', start + 1000, { matchId: m.id }); expect(m.phase).toBe('results');
    reconcile(s, result.at + DUEL.resultMs + 20_000, content);
    expect(m.winner).toBe(a.id); expect(m.reason).toBe('hp');
    expect(statsFor(m, m.players.findIndex(p => p.id === a.id)).damage).toBe(1000);
  });
  it('allows a new tab after the lease expires without resetting question time', () => {
    const { s, m, start } = match();
    expect(() => applyCommand(s, a, { action: 'answer', tab: 'another-tab', matchId: m.id, round: 1, questionId: m.rounds[0].questions[0].id, requestId: 'request-new-tab', value: 'a' }, start, content)).toThrow(/outra aba/);
    applyCommand(s, a, { action: 'sync', tab: 'another-tab', matchId: m.id }, start + 3000, content);
    const view = snapshot(s, a.id, 'another-tab', start + 3000, 1, true);
    expect(view.controller).toBe(true); expect(m.rounds[0].availableAt).toEqual([start, start]);
  });
  it('lets a player who left come back within the grace period, and a surrender hands the win over at once', () => {
    const away = match(); const bi = away.m.players.findIndex(p => p.id === b.id);
    const t = 1200 + DUEL.absenceMs - 1000;
    away.m.players[1 - bi].seenAt = t;
    reconcile(away.s, t, content);
    expect(away.m.phase).not.toBe('finished'); expect(away.m.phase).not.toBe('cancelled');
    command(away.s, b, 'sync', t + 500);
    expect(away.m.winner).toBeUndefined();
    command(away.s, b, 'leave', t + 800);
    expect(away.m.phase).toBe('finished'); expect(away.m.winner).toBe(a.id); expect(away.m.reason).toBe('surrender');
  });
  it('cancels preparation, forfeits one prolonged absence and cancels if both are absent', () => {
    const waiting: DuelStore = { queue: [], matches: [] }; command(waiting, a, 'join', 1000); command(waiting, b, 'join', 1001);
    reconcile(waiting, 17_000, content); expect(waiting.matches[0].phase).toBe('cancelled');
    const one = match(); one.m.players.find(p => p.id === b.id)!.seenAt = 20_000 + DUEL.absenceMs;
    reconcile(one.s, 20_000 + DUEL.absenceMs, content); expect(one.m.winner).toBe(b.id);
    const both = match(); reconcile(both.s, 20_000 + DUEL.absenceMs, content); expect(both.m.phase).toBe('cancelled'); expect(both.m.winner).toBeUndefined();
  });
});

describe('feedback de acerto/erro de cada resposta', () => {
  it('cada jogador recebe só a correção das próprias respostas, na ordem, sem dados do adversário nem a alternativa certa', () => {
    const { s, start } = match();
    present(s, start + 100);
    answer(s, a, true, start + 500);
    answer(s, a, false, start + 900);
    answer(s, b, false, start + 700);
    const mine = snapshot(s, 'a', tab(a), start + 1000, 1, false).match!;
    const theirs = snapshot(s, 'b', tab(b), start + 1000, 1, false).match!;
    expect(mine.myAnswers).toEqual([true, false]);
    expect(theirs.myAnswers).toEqual([false]);
    expect(mine.answered).toBe(2);
    // nada que entregue a alternativa certa
    expect(JSON.stringify(mine)).not.toMatch(/correctAnswer|accepted/);   // as alternativas aparecem como opções, mas nada marca a certa
    if (mine.question?.connections) expect(mine.question.connections.pairHashes).toEqual([]);   // tabuleiros: chaves sempre vazias
    expect(mine.question).not.toHaveProperty('correctAnswer');
  });
  it('sem respostas ainda, ou sem rodada, devolve lista vazia', () => {
    const { s, start } = match();
    present(s, start + 100);
    expect(snapshot(s, 'a', tab(a), start + 200, 1, false).match!.myAnswers).toEqual([]);
  });
});
