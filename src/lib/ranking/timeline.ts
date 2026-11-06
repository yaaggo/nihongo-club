/**
 * Linha do tempo (ms) das telas de subida e de descida de elo. É a MESMA para a animação (RankUpCelebration/RankDownCelebration)
 * e para a música (`lib/audio/rank-scores.ts`): o clímax sonoro cai exatamente em `burst`, quando o emblema muda.
 *  - charge:  o elo antigo começa a tremer e a energia sobe (ou o brilho se apaga, na descida);
 *  - burst:   o emblema troca (explosão luminosa na subida, quebra na descida);
 *  - settled: tudo assenta e o botão Continuar aparece;
 *  - nextStep: pausa entre duas evoluções seguidas quando a pessoa pulou mais de um elo.
 */
export interface RankTimeline { charge: number; burst: number; settled: number; nextStep: number }
export const RANK_UP_TIMELINE: RankTimeline = { charge: 800, burst: 1850, settled: 3300, nextStep: 1500 };
export const RANK_DOWN_TIMELINE: RankTimeline = { charge: 900, burst: 2100, settled: 3800, nextStep: 1500 };
