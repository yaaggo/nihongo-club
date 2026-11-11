import { JANKEN, type JankenPick, type JankenRound, type PublicJanken } from './types';

/**
 * Jo-ken-pô: o desempate de TODOS os duelos (hoje Karuta e Cabo de guerra). Quando um modo termina empatado,
 * ele chama `startJanken`, muda a própria fase para `janken` e, a cada reconciliação, chama `advanceJanken`
 * até sair um vencedor. あいこ (mesma escolha) repete; acaba no primeiro que perder.
 */
export interface JankenHost { janken?: JankenRound[] }

export class JankenError extends Error { status = 409; }

const BEATS: Record<JankenPick, JankenPick> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
export const JANKEN_PICKS: JankenPick[] = ['rock', 'paper', 'scissors'];
/** Quem vence a rodada (null = あいこ, mesma escolha). */
export const jankenWinner = (picks: JankenPick[]): number | null => picks[0] === picks[1] ? null : BEATS[picks[0]] === picks[1] ? 0 : 1;

/** Abre uma rodada. Na primeira, passe `now + JANKEN.introMs` para dar tempo da tela de "EMPATE". */
export function startJanken(match: JankenHost, startsAt: number) {
  match.janken ??= [];
  match.janken.push({ number: match.janken.length + 1, startsAt, deadlineAt: startsAt + JANKEN.pickMs, picks: [null, null] });
}

/** Escolha: uma por rodada, só dentro do tempo. O modo confere antes se está na fase `janken`. */
export function pickJanken(match: JankenHost, index: number, cmd: { round: number; pick: JankenPick }, now: number) {
  const round = match.janken?.at(-1);
  if (!round || round.number !== cmd.round || round.result) throw new JankenError('Esta rodada não está aceitando escolhas.');
  if (now < round.startsAt || now >= round.deadlineAt) throw new JankenError('Fora do tempo de escolha.');
  if (round.picks[index] !== null) return;
  round.picks[index] = cmd.pick;
}

/**
 * Avança o desempate até `now` (sem timers no servidor). Quem não escolheu a tempo recebe uma escolha aleatória,
 * então a partida nunca trava. Devolve o vencedor e o instante em que a revelação termina, ou null se ainda não acabou.
 */
export function advanceJanken(match: JankenHost, now: number, random: () => number = Math.random): { winner: number; at: number } | null {
  for (let guard = 0; guard < 50; guard++) {
    const round = match.janken!.at(-1)!;
    if (!round.result) {
      const both = round.picks.every((p) => p !== null);
      if (!both && now < round.deadlineAt) return null;
      const at = both ? Math.max(round.startsAt, Math.min(now, round.deadlineAt)) : round.deadlineAt;
      const auto = round.picks.map((p) => p === null);
      const picks = round.picks.map((p) => p ?? JANKEN_PICKS[Math.floor(random() * 3)]) as JankenPick[];
      round.result = { at, picks, winner: jankenWinner(picks), auto };
      continue;
    }
    const after = round.result.at + JANKEN.revealMs;
    if (now < after) return null;
    if (round.result.winner === null) { startJanken(match, after); continue; }   // あいこ: de novo
    return { winner: round.result.winner, at: after };
  }
  return null;
}

/** O que cada jogador vê: a rodada atual diz só se o adversário JÁ escolheu, nunca o quê; o resto vem na história. */
export function publicJanken(match: JankenHost, me: number): PublicJanken | null {
  if (!match.janken?.length) return null;
  const round = match.janken.at(-1)!;
  return { round: round.number, startsAt: round.startsAt, deadlineAt: round.deadlineAt, myPick: round.picks[me], rivalPicked: round.picks[1 - me] !== null,
    history: match.janken.filter((r) => r.result).map((r) => r.result!) };
}
