/** Resultado de uma partida do desafio (ordem do ranking: mais acertos; empate pelo menor tempo). */
export interface ChallengeScore { correct_answers: number; duration_ms: number }

/**
 * A partida bate o recorde pessoal? Precisa ter pelo menos um acerto e ser melhor que o melhor anterior
 * (mais acertos, ou os mesmos acertos em menos tempo). Sem partida anterior, o primeiro resultado com acertos já é o recorde.
 */
export function beatsRecord(current: ChallengeScore, previousBest: ChallengeScore | null | undefined): boolean {
  if (current.correct_answers <= 0) return false;
  if (!previousBest) return true;
  return current.correct_answers > previousBest.correct_answers
    || (current.correct_answers === previousBest.correct_answers && current.duration_ms > 0 && current.duration_ms < previousBest.duration_ms);
}
