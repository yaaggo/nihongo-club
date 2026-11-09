// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as content from '@/lib/content/data';
import { applyCommand, snapshot, type DuelActor } from '../engine';
import { makeTypingStages, stageWinner, typingBank, typingStats } from '../typing';
import { DUEL, TYPING, type DuelCommand, type DuelStore, type TypingMatch } from '../types';

const a: DuelActor = { id: 'a', name: 'A', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k'] };
const b: DuelActor = { id: 'b', name: 'B', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k', 'hiragana-linha-s'] };
const tab = (actor: DuelActor) => `tab-${actor.id}-12345678`;
const run = (s: DuelStore, actor: DuelActor, cmd: Record<string, unknown>, now: number) =>
  applyCommand(s, actor, { tab: tab(actor), ...cmd } as DuelCommand, now, content);

function race() {
  const s: DuelStore = { queue: [], matches: [] };
  run(s, a, { action: 'join', mode: 'typing' }, 1000);
  run(s, b, { action: 'join', mode: 'typing' }, 1100);
  const m = s.matches[0] as TypingMatch;
  run(s, a, { action: 'ready', matchId: m.id }, 1200); run(s, b, { action: 'ready', matchId: m.id }, 1200);
  // quem entra por último na fila fica como jogador 0 (mesma regra do duelo de perguntas)
  return { s, m, ia: m.players.findIndex((p) => p.id === 'a'), ib: m.players.findIndex((p) => p.id === 'b') };
}
/** Digita a fase inteira: `wrong` = índices das palavras erradas; `gap` = ms entre palavras. */
function typeStage(s: DuelStore, m: TypingMatch, actor: DuelActor, from: number, gap: number, wrong: number[] = []) {
  const stage = m.stages[m.current];
  stage.words.forEach((word, i) => run(s, actor, { action: 'type', matchId: m.id, stage: stage.number, index: i, requestId: crypto.randomUUID(), value: wrong.includes(i) ? 'xx' : word }, from + gap * (i + 1)));
  return from + gap * stage.words.length;
}

describe('KanaClimb: conteúdo', () => {
  it('só usa palavras escritas com kana que os módulos ensinam (combinações contam cada kana)', () => {
    const { words, sentences } = typingBank(content, ['hiragana-vogais']);
    expect(words.length).toBeGreaterThanOrEqual(5);
    expect(words.every((w) => [...w].every((c) => 'あいうえお'.includes(c)))).toBe(true);
    expect(sentences).toEqual([]);
    const all = content.MODULES.filter((m) => m.is_available).map((m) => m.id);
    const full = typingBank(content, all);
    expect(full.words.some((w) => /[ゃゅょ]/.test(w))).toBe(true);
    expect(full.sentences.length).toBeGreaterThan(10);
    expect(full.sentences.every((parts) => parts.length >= 2 && parts.every((p) => !/[\s。、]/.test(p)))).toBe(true);
  });
  it('monta cinco fases; frases só quando os dois já sabem o bastante', () => {
    const early = makeTypingStages(content, ['hiragana-vogais']);
    expect(early).toHaveLength(TYPING.stages);
    expect(early.every((s) => s.kind === 'words' && s.words.length === TYPING.wordsPerStage)).toBe(true);
    const all = content.MODULES.filter((m) => m.is_available).map((m) => m.id);
    const late = makeTypingStages(content, all, () => 0.1);   // random baixo → sempre sorteia frase
    expect(late.some((s) => s.kind === 'sentence')).toBe(true);
    expect(late.every((s) => s.words.length >= 4)).toBe(true);
  });
});

describe('KanaClimb: partida', () => {
  it('só junta quem procura o mesmo modo', () => {
    const s: DuelStore = { queue: [], matches: [] };
    run(s, a, { action: 'join', mode: 'typing' }, 1000);
    run(s, b, { action: 'join' }, 1100);
    expect(s.matches).toHaveLength(0);
    expect(s.queue.map((q) => q.mode)).toEqual(['typing', 'quiz']);
    const c: DuelActor = { ...a, id: 'c' };
    run(s, c, { action: 'join', mode: 'typing' }, 1200);
    expect((s.matches[0] as TypingMatch).mode).toBe('typing');
    expect(s.queue.map((q) => q.id)).toEqual(['b']);
  });

  it('as palavras só aparecem na largada; quem termina primeiro ganha o checkpoint', () => {
    const { s, m, ia } = race();
    const start = m.stages[0].startsAt;
    expect(snapshot(s, 'a', tab(a), start - 100, 1, true).typing?.words).toBeNull();
    expect(snapshot(s, 'a', tab(a), start + 10, 1, true).typing?.words).toEqual(m.stages[0].words);
    const end = typeStage(s, m, a, start, 900);
    typeStage(s, m, b, start, 1200);
    expect(m.stages[0].result?.winner).toBe(ia);
    expect(m.phase).toBe('break');
    expect(snapshot(s, 'b', tab(b), end + 2000, 1, true).typing?.checkpoints).toEqual([ia]);
  });

  it('palavra errada não pode ser corrigida e custa penalidade (quem chegou antes pode perder)', () => {
    const { s, m, ia, ib } = race();
    const start = m.stages[0].startsAt;
    typeStage(s, m, a, start, 900, [0, 1]);   // termina antes, mas com 2 erros (+3 s)
    typeStage(s, m, b, start, 1300);           // 1,5 s depois, sem erros
    expect(m.stages[0].result?.wrong[ia]).toBe(2);
    expect(m.stages[0].result?.wrong[ib]).toBe(0);
    expect(m.stages[0].result?.winner).toBe(ib);
    expect(() => run(s, a, { action: 'type', matchId: m.id, stage: 1, index: 0, requestId: crypto.randomUUID(), value: m.stages[0].words[0] }, start + 7000)).toThrow();
  });

  it('errar custa 3 s e a palavra errada não conta para o kana por minuto (que usa o tempo com penalidade)', () => {
    expect(TYPING.wrongPenaltyMs).toBe(3000);
    const { s, m, ia, ib } = race();
    const start = m.stages[0].startsAt;
    typeStage(s, m, a, start, 900, [0]);   // uma palavra errada
    typeStage(s, m, b, start, 900);         // mesmo ritmo, sem erro
    const stage = m.stages[0];
    expect(stage.result?.times[ia]).toBe(stage.result!.times[ib]! + 3000);
    const withError = typingStats(m, ia), clean = typingStats(m, ib);
    const kana = (word: string) => [...word].length;
    const total = stage.words.reduce((sum, w) => sum + kana(w), 0);
    const expectedMs = (stage.finishedAt[ia]! - stage.startsAt) + 3000;
    expect(withError.kpm).toBe(Math.round((total - kana(stage.words[0])) / (expectedMs / 60_000)));
    expect(withError.kpm).toBeLessThan(clean.kpm);
  });

  it('digitação rápida demais conta como erro', () => {
    const { s, m, ia } = race();
    const stage = m.stages[0];
    run(s, a, { action: 'type', matchId: m.id, stage: 1, index: 0, requestId: crypto.randomUUID(), value: stage.words[0] }, stage.startsAt + 5);
    expect(stage.commits[ia][0].correct).toBe(false);
  });

  it('palavras que chegam juntas (rede lenta) não viram erro se o ritmo da fase é humano', () => {
    const { s, m, ia } = race();
    const stage = m.stages[0];
    const late = stage.startsAt + 8000;   // 8 s de fase: ritmo normal
    stage.words.forEach((word, i) => run(s, a, { action: 'type', matchId: m.id, stage: 1, index: i, requestId: crypto.randomUUID(), value: word }, late + i * 5));
    expect(stage.commits[ia].every((c) => c.correct)).toBe(true);
  });

  /** Joga fases até a partida acabar; `aWins(i)` diz se A vence a fase i (A mais rápido) ou B. */
  function play(aWins: (i: number) => boolean) {
    const { s, m, ia } = race();
    let now = 0, played = 0;
    while (m.phase !== 'finished' && played < TYPING.stages) {
      const stage = m.stages[m.current];
      typeStage(s, m, a, stage.startsAt, aWins(played) ? 800 : 1500);
      typeStage(s, m, b, stage.startsAt, aWins(played) ? 1500 : 800);
      now = stage.result!.at + TYPING.breakMs;
      run(s, a, { action: 'sync' }, now); run(s, b, { action: 'sync' }, now);
      played++;
    }
    return { s, m, ia, now, played };
  }

  it('três fases vencidas encerram a subida (não precisa jogar as outras)', () => {
    const { s, m, ia, now, played } = play(() => true);
    expect(played).toBe(TYPING.winsNeeded);
    expect(m.phase).toBe('finished');
    expect(m.winner).toBe('a');
    expect(m.reason).toBe('checkpoints');
    expect(typingStats(m, ia).checkpoints).toBe(3);
    expect(snapshot(s, 'a', tab(a), now, 1, true, m.id).typing?.stats).toHaveLength(2);
  });

  it('2 × 2 vai até a quinta fase, que decide', () => {
    const { m, played } = play((i) => i === 1 || i === 3 || i === 4);
    expect(played).toBe(5);
    expect(m.winner).toBe('a');
  });

  it('ninguém terminou: decide quem acertou mais palavras; empate fica sem dono', () => {
    const { m } = race();
    const stage = m.stages[0];
    stage.commits = [[{ requestId: 'r1', index: 0, value: stage.words[0], correct: true, at: 1 }], []];
    expect(stageWinner(stage)).toBe(0);
    stage.commits = [[], []];
    expect(stageWinner(stage)).toBeNull();
  });

  it('cursor do adversário: só vale para a palavra atual e respeita o tamanho dela', () => {
    const { s, m, ib } = race();
    const start = m.stages[0].startsAt;
    run(s, b, { action: 'sync', progress: { stage: 1, word: 0, chars: 2 } }, start + 300);
    expect(snapshot(s, 'a', tab(a), start + 300, 1, true).typing?.players[ib].progress).toEqual({ stage: 1, word: 0, chars: 2 });
    run(s, b, { action: 'sync', progress: { stage: 1, word: 3, chars: 1 } }, start + 400);   // pula palavra: ignorado
    expect(m.players[ib].progress.word).toBe(0);
  });

  it('desistir dá a vitória ao adversário; ausência longa também', () => {
    const first = race();
    run(first.s, b, { action: 'leave', matchId: first.m.id }, first.m.stages[0].startsAt + 100);
    expect(first.m.winner).toBe('a');
    expect(first.m.reason).toBe('surrender');
    const second = race();
    const late = second.m.stages[0].startsAt + DUEL.absenceMs + 1000;
    second.m.players[second.ia].seenAt = second.m.stages[0].startsAt;
    second.m.players[second.ib].seenAt = late - 1000;
    run(second.s, b, { action: 'sync' }, late);
    expect(second.m.winner).toBe('b');
    expect(second.m.reason).toBe('connection');
  });
});
