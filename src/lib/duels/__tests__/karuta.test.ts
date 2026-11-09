// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as content from '@/lib/content/data';
import { applyCommand, snapshot, type DuelActor } from '../engine';
import { makeKarutaCards } from '../karuta';
import { DUEL, JANKEN, KARUTA, type DuelCommand, type DuelStore, type KarutaMatch } from '../types';

const a: DuelActor = { id: 'a', name: 'A', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k'] };
const b: DuelActor = { id: 'b', name: 'B', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k'] };
const tab = (actor: DuelActor) => `tab-${actor.id}-12345678`;
const run = (s: DuelStore, actor: DuelActor, cmd: Record<string, unknown>, now: number, receivedAt?: number) =>
  applyCommand(s, actor, { tab: tab(actor), ...cmd } as DuelCommand, now, content, receivedAt);

function game() {
  const s: DuelStore = { queue: [], matches: [] };
  run(s, a, { action: 'join', mode: 'karuta' }, 1000);
  run(s, b, { action: 'join', mode: 'karuta' }, 1100);
  const m = s.matches[0] as KarutaMatch;
  run(s, a, { action: 'ready', matchId: m.id }, 1200); run(s, b, { action: 'ready', matchId: m.id }, 1200);
  return { s, m, ia: m.players.findIndex((p) => p.id === 'a'), ib: m.players.findIndex((p) => p.id === 'b') };
}
const turnOf = (m: KarutaMatch) => m.turns.at(-1)!;
const grab = (s: DuelStore, m: KarutaMatch, actor: DuelActor, cardId: string, now: number, receivedAt?: number) =>
  run(s, actor, { action: 'grab', matchId: m.id, turn: turnOf(m).number, cardId, requestId: crypto.randomUUID() }, now, receivedAt);

describe('karuta: cartas', () => {
  it('dez cartas distintas, só com kana que os dois sabem; sem kana pequeno solto', () => {
    const cards = makeKarutaCards(content, ['hiragana-vogais']);
    expect(cards).toHaveLength(KARUTA.cards);
    expect(new Set(cards).size).toBe(cards.length);
    expect(cards.every((c) => [...c].every((ch) => 'あいうえお'.includes(ch)))).toBe(true);
  });
});

describe('karuta: partida', () => {
  it('o texto da vez chega pouco antes da leitura (para tocar junto) e a carta nunca é marcada na mesa', () => {
    const { s, m } = game();
    const turn = turnOf(m);
    const early = snapshot(s, 'a', tab(a), turn.readAt - KARUTA.leadMs - 50, 1, true).karuta!;
    expect(early.reading).toBeNull();
    const before = snapshot(s, 'a', tab(a), turn.readAt - 50, 1, true).karuta!;
    expect(before.reading).toBe(m.cards.find((c) => c.id === turn.cardId)!.text);
    const after = snapshot(s, 'a', tab(a), turn.readAt + 10, 1, true).karuta!;
    expect(after.reading).toBe(m.cards.find((c) => c.id === turn.cardId)!.text);
    expect(Object.keys(after.cards[0]).sort()).toEqual(['id', 'owner', 'resolvedAt', 'text']);
  });

  it('quem clica primeiro na carta certa leva; o outro chega tarde e não leva', () => {
    const { s, m, ia } = game();
    const turn = turnOf(m);
    grab(s, m, a, turn.cardId, turn.readAt + 900);
    grab(s, m, b, turn.cardId, turn.readAt + 950);
    const card = m.cards.find((c) => c.id === turn.cardId)!;
    expect(card.owner).toBe(ia);
    expect(turn.result?.winner).toBe(ia);
  });

  it('vale a chegada ao servidor: quem chegou antes leva mesmo se a gravação dele passar depois', () => {
    const { s, m, ib } = game();
    const turn = turnOf(m);
    grab(s, m, b, turn.cardId, turn.readAt + 1500, turn.readAt + 700);   // chegou em 700 ms, gravou em 1500
    expect(turn.result?.winner).toBe(ib);
    expect(turn.result?.at).toBe(turn.readAt + 700);
  });

  it('clique errado congela 1 s (cliques nesse tempo são recusados) e conta erro', () => {
    const { s, m, ia } = game();
    const turn = turnOf(m);
    const wrong = m.cards.find((c) => c.id !== turn.cardId)!;
    grab(s, m, a, wrong.id, turn.readAt + 300);
    expect(m.players[ia].wrong).toBe(1);
    expect(() => grab(s, m, a, turn.cardId, turn.readAt + 800)).toThrow(/congelado/);
    grab(s, m, a, turn.cardId, turn.readAt + 1400);
    expect(m.cards.find((c) => c.id === turn.cardId)!.owner).toBe(ia);
  });

  it('não dá para clicar antes da leitura', () => {
    const { s, m } = game();
    expect(() => grab(s, m, a, turnOf(m).cardId, turnOf(m).readAt - 100)).toThrow(/leitura/);
  });

  it('ninguém pegou no tempo: a carta sai sem dono e a próxima é lida depois da pausa', () => {
    const { s, m } = game();
    const turn = turnOf(m);
    run(s, a, { action: 'sync' }, turn.deadlineAt + 10);
    expect(m.cards.find((c) => c.id === turn.cardId)!.resolvedAt).toBe(turn.deadlineAt);
    expect(turn.result?.winner).toBeNull();
    const nextAt = turn.deadlineAt + KARUTA.revealMs;
    run(s, a, { action: 'sync' }, nextAt); run(s, b, { action: 'sync' }, nextAt);
    expect(m.turns).toHaveLength(2);
    expect(turnOf(m).readAt).toBe(nextAt + KARUTA.gapMs);
  });

  it('acaba quando o resultado não muda mais (6 de 10) e vence quem tem mais cartas', () => {
    const { s, m, ia } = game();
    let now = 0;
    for (let i = 0; i < KARUTA.cards && m.phase !== 'finished'; i++) {
      const turn = turnOf(m);
      grab(s, m, a, turn.cardId, turn.readAt + 600);
      now = turn.result!.at + KARUTA.revealMs;
      run(s, a, { action: 'sync' }, now); run(s, b, { action: 'sync' }, now);
    }
    expect(m.phase).toBe('finished');
    expect(m.cards.filter((c) => c.owner === ia)).toHaveLength(6);
    expect(m.winner).toBe('a');
    expect(m.reason).toBe('cards');
  });

  it('desistir dá a vitória ao outro; ausência longa também', () => {
    const first = game();
    run(first.s, b, { action: 'leave', matchId: first.m.id }, turnOf(first.m).readAt + 10);
    expect(first.m.winner).toBe('a');
    const second = game();
    const late = turnOf(second.m).readAt + DUEL.absenceMs + 1000;
    second.m.players[second.ia].seenAt = turnOf(second.m).readAt;
    second.m.players[second.ib].seenAt = late - 500;
    run(second.s, b, { action: 'sync' }, late);
    expect(second.m.winner).toBe('b');
    expect(second.m.reason).toBe('connection');
  });
});

describe('karuta: desempate no jo-ken-pô', () => {
  /** Empata 5 × 5: A pega nas vezes pares, B nas ímpares. */
  function tied() {
    const g = game();
    for (let i = 0; i < KARUTA.cards; i++) {
      const turn = turnOf(g.m);
      grab(g.s, g.m, i % 2 ? b : a, turn.cardId, turn.readAt + 600);
      const at = turn.result!.at + KARUTA.revealMs;
      run(g.s, a, { action: 'sync' }, at); run(g.s, b, { action: 'sync' }, at);
    }
    return g;
  }
  const pick = (g: ReturnType<typeof game>, actor: DuelActor, value: string, now: number) =>
    run(g.s, actor, { action: 'janken', matchId: g.m.id, round: g.m.janken!.at(-1)!.number, pick: value }, now);

  it('empate em cartas não termina a partida: começa o jo-ken-pô', () => {
    const g = tied();
    expect(g.m.cards.filter((c) => c.owner === g.ia)).toHaveLength(5);
    expect(g.m.phase).toBe('janken');
    expect(g.m.janken).toHaveLength(1);
  });

  it('a escolha do adversário fica escondida até o resultado', () => {
    const g = tied();
    const round = g.m.janken![0];
    pick(g, b, 'paper', round.startsAt + 100);
    const view = snapshot(g.s, 'a', tab(a), round.startsAt + 200, 1, true).karuta!.janken!;
    expect(view.rivalPicked).toBe(true);
    expect(view.myPick).toBeNull();
    expect(JSON.stringify(view)).not.toContain('paper');
  });

  it('あいこ (mesma escolha) repete; acaba no primeiro que perder', () => {
    const g = tied();
    let round = g.m.janken![0];
    pick(g, a, 'rock', round.startsAt + 100); pick(g, b, 'rock', round.startsAt + 200);
    expect(round.result?.winner).toBeNull();
    const next = round.result!.at + JANKEN.revealMs;
    run(g.s, a, { action: 'sync' }, next); run(g.s, b, { action: 'sync' }, next);
    expect(g.m.janken).toHaveLength(2);
    round = g.m.janken![1];
    pick(g, a, 'rock', round.startsAt + 100); pick(g, b, 'scissors', round.startsAt + 150);
    expect(round.result?.winner).toBe(g.ia);
    expect(g.m.phase).toBe('janken');   // ainda mostrando o resultado
    run(g.s, a, { action: 'sync' }, round.result!.at + JANKEN.revealMs);
    expect(g.m.phase).toBe('finished');
    expect(g.m.winner).toBe('a');
    expect(g.m.reason).toBe('janken');
  });

  it('quem não escolhe a tempo recebe uma escolha aleatória (não trava)', () => {
    const g = tied();
    const round = g.m.janken![0];
    pick(g, a, 'paper', round.startsAt + 100);
    run(g.s, a, { action: 'sync' }, round.deadlineAt + 10);
    expect(round.result?.auto[g.ib]).toBe(true);
    expect(round.result?.picks[g.ia]).toBe('paper');
    expect(() => pick(g, b, 'rock', round.deadlineAt + 20)).toThrow();
  });
});

