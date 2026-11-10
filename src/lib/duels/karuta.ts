import { randomUUID } from 'node:crypto';
import type { LearningContent } from '@/lib/content/repository';
import { knownKana, typingBank } from './typing';
import { DUEL, JANKEN, KARUTA, type JankenPick, type KarutaMatch, type PublicKaruta, type QueueEntry } from './types';

/**
 * Karuta (かるた): dez cartas na mesa com palavras (ou kana) que OS DOIS já sabem. A cada vez, a voz lê uma delas e
 * os dois tentam clicar nela primeiro: quem acerta leva a carta; clicar na errada congela por 1 s. Quem levar mais
 * cartas vence — e a partida acaba assim que o resultado não pode mais mudar.
 */

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** As cartas: palavras curtas (até 4 kana, para a leitura ser rápida) e, se faltar, kana sozinhos. Sem repetir texto. */
export function makeKarutaCards(content: LearningContent, modules: string[], random: () => number = Math.random): string[] {
  const { words } = typingBank(content, modules);
  const short = shuffled(words.filter((w) => [...w].length <= 4), random);
  const picked = short.slice(0, KARUTA.cards);
  if (picked.length < KARUTA.cards) {
    // kana soltos (sem os pequenos ゃ ゅ ょ っ, que não se leem sozinhos)
    const kana = shuffled([...knownKana(content, modules)].filter((c) => !'ゃゅょっ'.includes(c) && !picked.includes(c)), random);
    picked.push(...kana.slice(0, KARUTA.cards - picked.length));
  }
  if (picked.length < KARUTA.minCards) throw new Error('Ainda não há cartas suficientes em comum para o karuta.');
  return picked;
}

export function newKarutaMatch(players: QueueEntry[], modules: string[], content: LearningContent, now: number): KarutaMatch {
  const texts = makeKarutaCards(content, modules);
  return {
    mode: 'karuta', id: randomUUID(), createdAt: now, modules, phase: 'preparing',
    players: players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, ready: false, seenAt: now, tab: p.tab, leaseAt: now, frozenUntil: 0, wrong: 0 })),
    cards: texts.map((text) => ({ id: randomUUID().slice(0, 8), text, owner: null, resolvedAt: null })),
    turns: [], misses: [],
  };
}

const terminal = (m: KarutaMatch) => m.phase === 'finished' || m.phase === 'cancelled';
export const isKaruta = (m: { mode?: string }): m is KarutaMatch => m.mode === 'karuta';

export function endKaruta(match: KarutaMatch, now: number, winner: number | null, reason: KarutaMatch['reason']) {
  match.phase = winner === null ? 'cancelled' : 'finished'; match.winner = winner === null ? undefined : match.players[winner].id;
  match.reason = reason; match.finishedAt = now;
}

const counts = (match: KarutaMatch) => [0, 1].map((i) => match.cards.filter((c) => c.owner === i).length);

function finish(match: KarutaMatch, now: number) {
  const [a, b] = counts(match);
  // empate em cartas: desempate no jo-ken-pô, até o primeiro que perder
  if (a === b) { startJanken(match, now + JANKEN.introMs); return; }
  const winner = a > b ? 0 : 1;
  match.phase = 'finished'; match.finishedAt = now;
  match.winner = match.players[winner].id;
  match.reason = 'cards';
}

const BEATS: Record<JankenPick, JankenPick> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
export const JANKEN_PICKS: JankenPick[] = ['rock', 'paper', 'scissors'];
/** Quem vence a rodada (null = あいこ, mesma escolha). */
export const jankenWinner = (picks: JankenPick[]): number | null => picks[0] === picks[1] ? null : BEATS[picks[0]] === picks[1] ? 0 : 1;

function startJanken(match: KarutaMatch, startsAt: number) {
  match.janken ??= [];
  match.janken.push({ number: match.janken.length + 1, startsAt, deadlineAt: startsAt + JANKEN.pickMs, picks: [null, null] });
  match.phase = 'janken';
}

/** Fecha a rodada: quem não escolheu a tempo recebe uma escolha aleatória (a partida nunca trava). */
function resolveJanken(match: KarutaMatch, at: number, random: () => number) {
  const round = match.janken!.at(-1)!;
  const auto = round.picks.map((p) => p === null);
  const picks = round.picks.map((p) => p ?? JANKEN_PICKS[Math.floor(random() * 3)]) as JankenPick[];
  round.result = { at, picks, winner: jankenWinner(picks), auto };
}

/** Escolha no jo-ken-pô: uma por rodada, só dentro do tempo. */
export function pickJanken(match: KarutaMatch, index: number, cmd: { round: number; pick: JankenPick }, now: number) {
  const round = match.janken?.at(-1);
  if (match.phase !== 'janken' || !round || round.number !== cmd.round || round.result) throw new KarutaError('Esta rodada não está aceitando escolhas.');
  if (now < round.startsAt || now >= round.deadlineAt) throw new KarutaError('Fora do tempo de escolha.');
  if (round.picks[index] !== null) return;
  round.picks[index] = cmd.pick;
}

/** Ninguém alcança mais (ou acabaram as cartas): a partida termina. */
function decided(match: KarutaMatch): boolean {
  const remaining = match.cards.filter((c) => c.resolvedAt === null).length;
  const [a, b] = counts(match);
  return remaining === 0 || a > b + remaining || b > a + remaining;
}

function nextTurn(match: KarutaMatch, readAt: number, random: () => number = Math.random) {
  const remaining = match.cards.filter((c) => c.resolvedAt === null);
  const card = remaining[Math.floor(random() * remaining.length)];
  match.turns.push({ number: match.turns.length + 1, cardId: card.id, readAt, deadlineAt: readAt + KARUTA.turnMs });
  match.phase = 'playing';
}

/** Reconciliação a cada requisição (sem timers no servidor), como nos outros modos. */
export function reconcileKaruta(match: KarutaMatch, now: number, random: () => number = Math.random) {
  if (terminal(match)) return;
  if (match.phase === 'preparing') {
    if (now - match.createdAt >= KARUTA.preparationMs) { endKaruta(match, now, null, 'preparation'); return; }
    if (match.players.every((p) => p.ready)) nextTurn(match, now + KARUTA.countdownMs);
    return;
  }
  const absent = match.players.map((p) => now - p.seenAt > DUEL.absenceMs);
  if (absent.some(Boolean)) { endKaruta(match, now, absent.every(Boolean) ? null : absent[0] ? 1 : 0, 'connection'); return; }
  for (let guard = 0; guard < KARUTA.cards * 2 + 2; guard++) {
    const turn = match.turns.at(-1)!;
    if (match.phase === 'playing') {
      if (now < turn.deadlineAt) return;
      // ninguém pegou a tempo: a carta sai da mesa sem dono
      const card = match.cards.find((c) => c.id === turn.cardId)!;
      card.resolvedAt = turn.deadlineAt;
      turn.result = { at: turn.deadlineAt, winner: null };
      match.phase = 'reveal';
      continue;
    }
    if (match.phase === 'janken') {
      const round = match.janken!.at(-1)!;
      if (!round.result) {
        const both = round.picks.every((p) => p !== null);
        if (!both && now < round.deadlineAt) return;
        resolveJanken(match, both ? Math.max(round.startsAt, Math.min(now, round.deadlineAt)) : round.deadlineAt, random);
        continue;
      }
      const after = round.result.at + JANKEN.revealMs;
      if (now < after) return;
      if (round.result.winner === null) { startJanken(match, after); continue; }   // あいこ: de novo
      match.phase = 'finished'; match.finishedAt = after;
      match.winner = match.players[round.result.winner].id; match.reason = 'janken';
      return;
    }
    if (match.phase === 'reveal') {
      const next = turn.result!.at + KARUTA.revealMs;
      if (now < next) return;
      if (decided(match)) { finish(match, now); return; }
      nextTurn(match, next + KARUTA.gapMs);
      continue;
    }
    return;
  }
}

export class KarutaError extends Error { constructor(message: string, public status = 409) { super(message); } }

/**
 * Clique numa carta. Vale a CHEGADA ao servidor (`receivedAt`): quem chega primeiro com a carta certa leva.
 * Carta errada congela por 1 s (e cliques congelados são recusados).
 */
export function grabCard(match: KarutaMatch, index: number, cmd: { turn: number; cardId: string; requestId: string }, now: number, receivedAt = now): 'taken' | 'wrong' | 'late' {
  if (match.players[index].lastGrab === cmd.requestId) return 'late';
  const turn = match.turns.at(-1);
  if (!turn || match.phase !== 'playing' || turn.number !== cmd.turn) return 'late';
  const at = Math.min(now, receivedAt);
  if (at < turn.readAt) throw new KarutaError('Espere a leitura.');
  const player = match.players[index];
  if (at < player.frozenUntil) throw new KarutaError('Você está congelado por um instante.');
  player.lastGrab = cmd.requestId;
  const card = match.cards.find((c) => c.id === cmd.cardId && c.resolvedAt === null);
  if (!card) return 'late';
  if (card.id === turn.cardId) {
    card.owner = index; card.resolvedAt = at;
    turn.result = { at, winner: index };
    match.phase = 'reveal';
    return 'taken';
  }
  player.wrong++; player.frozenUntil = at + KARUTA.freezeMs;
  match.misses.push({ by: index, cardId: card.id, at, turn: turn.number });
  if (match.misses.length > 40) match.misses.splice(0, match.misses.length - 40);
  return 'wrong';
}

export function publicKaruta(match: KarutaMatch, me: number, now: number, controller: boolean): PublicKaruta {
  const turn = match.turns.at(-1) ?? null;
  const owned = counts(match);
  // chega um pouco antes, para as duas telas agendarem a voz no mesmo instante (cliques antes de readAt seguem recusados)
  const reading = controller && turn && now >= turn.readAt - KARUTA.leadMs ? match.cards.find((c) => c.id === turn.cardId)!.text : null;
  return {
    id: match.id, mode: 'karuta', createdAt: match.createdAt, phase: match.phase, me,
    players: match.players.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, ready: p.ready, connected: now - p.seenAt < 6000, cards: owned[i], wrong: p.wrong, frozenUntil: p.frozenUntil })),
    // a mesa: só texto e id (a carta da vez NÃO é marcada); quem levou cada carta já resolvida
    cards: match.cards.map((c) => ({ id: c.id, text: c.text, owner: c.owner, resolvedAt: c.resolvedAt })),
    turn: turn?.number ?? 0, totalCards: match.cards.length, readAt: turn?.readAt ?? 0, deadlineAt: turn?.deadlineAt ?? 0,
    reading,
    result: turn?.result ? { ...turn.result, cardId: turn.cardId } : null,
    misses: match.misses.filter((m) => now - m.at < 2000).map((m) => ({ by: m.by, cardId: m.cardId, at: m.at })),
    janken: match.janken?.length ? (() => {
      const round = match.janken!.at(-1)!;
      // a escolha do adversário só aparece no resultado (na história); antes, só se ele já escolheu
      return { round: round.number, startsAt: round.startsAt, deadlineAt: round.deadlineAt, myPick: round.picks[me], rivalPicked: round.picks[1 - me] !== null,
        history: match.janken!.filter((r) => r.result).map((r) => r.result!) };
    })() : null,
    winner: match.winner, reason: match.reason,
  };
}
