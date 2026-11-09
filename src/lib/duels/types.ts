import type { ClientQuestion, GeneratedQuestion } from '@/lib/exercises/generator';

export const DUEL = { hp: 1000, questions: 5, roundMs: 60_000, countdownMs: 4000, resultMs: 5500, preparationMs: 15_000, absenceMs: 60_000, basePoints: 200, speedPoints: 70, speedWindowMs: 6000, pressure: 0.25, pressureAfter: 4, queueMs: 12_000, leaseMs: 5000, heartbeatMs: 2000, keepFinishedMs: 120_000 } as const;
export interface DuelIdentity { id: string; name: string; avatar: string | null }
export interface DuelPlayer extends DuelIdentity { hp: number; wins: number; ready: boolean; seenAt: number; tab: string; leaseAt: number }
export interface DuelAnswer { requestId: string; questionId: string; value: string; correct: boolean; points: number; elapsedMs: number; receivedAt: number }
export interface RoundResult { at: number; scores: number[]; winner: number | null; base: number; multiplier: number; damage: number; effective: number; hpBefore: number[]; hpAfter: number[] }
export interface DuelRound { number: number; startsAt: number; deadlineAt: number; questions: GeneratedQuestion[]; answers: DuelAnswer[][]; availableAt: number[]; result?: RoundResult }
export interface DuelMatch { mode?: 'quiz'; id: string; createdAt: number; modules: string[]; players: DuelPlayer[]; phase: 'preparing' | 'playing' | 'results' | 'finished' | 'cancelled'; rounds: DuelRound[]; winner?: string; reason?: 'hp' | 'surrender' | 'connection' | 'preparation'; finishedAt?: number }
export interface QueueEntry extends DuelIdentity { modules: string[]; joinedAt: number; seenAt: number; tab: string; leaseAt: number; /** Modo procurado (sem campo = perguntas e respostas). */ mode?: DuelMode }
export interface DuelStore { queue: QueueEntry[]; matches: (DuelMatch | TypingMatch)[]; traffic?: Record<string, { since: number; count: number }> }
export interface DuelStats { rounds: number; correct: number; total: number; accuracy: number; averageMs: number | null; damage: number; multiplier: number }
export interface PublicMatch { id: string; createdAt: number; modules: string[]; phase: DuelMatch['phase']; players: (DuelIdentity & { hp: number; multiplier: number; ready: boolean; connected: boolean })[]; me: number; round: number; startsAt: number; deadlineAt: number; answered: number; /** Acerto (true) ou erro (false) de cada resposta SUA na rodada atual, em ordem. Nunca traz a alternativa certa nem nada do adversário. */ myAnswers: boolean[]; question: ClientQuestion | null; result: RoundResult | null; winner?: string; reason?: DuelMatch['reason']; stats: DuelStats[] }
export interface DuelSnapshot { serverNow: number; version: number; local: boolean; queueSince: number | null; /** Modo da busca em andamento. */ queueMode?: DuelMode; match: PublicMatch | null; typing?: PublicTyping | null; controller: boolean }
export type DuelCommand =
  | { action: 'sync' | 'join' | 'cancel' | 'ready' | 'leave'; tab: string; matchId?: string; mode?: DuelMode; progress?: TypingProgress }
  | { action: 'answer'; tab: string; matchId: string; round: number; questionId: string; requestId: string; value: string }
  | { action: 'type'; tab: string; matchId: string; stage: number; index: number; requestId: string; value: string };

/** Modos de duelo: perguntas e respostas (o original) e a corrida de digitação KanaClimb. */
export type DuelMode = 'quiz' | 'typing';

/**
 * KanaClimb: cinco fases (checkpoints) de palavras — e, quando os dois já sabem o bastante, frases — até o topo.
 * Em cada fase vence quem termina primeiro (cada palavra errada soma uma penalidade); vence o duelo quem ganha mais fases.
 */
export const TYPING = { stages: 5, winsNeeded: 3, wordsPerStage: 5, stageMs: 45_000, countdownMs: 4000, breakMs: 4500, wrongPenaltyMs: 1500, minMsPerKana: 45, sentenceChance: 0.4, maxWordLength: 40 } as const;
/** Onde a pessoa está agora: fase, palavra e quantos kana já digitou dela (o cursor que o adversário vê). */
export interface TypingProgress { stage: number; word: number; chars: number }
export interface TypingCommit { requestId: string; index: number; value: string; correct: boolean; at: number }
export interface TypingStageResult { at: number; winner: number | null; times: (number | null)[]; correct: number[]; wrong: number[] }
export interface TypingStage { number: number; kind: 'words' | 'sentence'; words: string[]; startsAt: number; deadlineAt: number; commits: TypingCommit[][]; finishedAt: (number | null)[]; result?: TypingStageResult }
export interface TypingPlayer extends DuelIdentity { ready: boolean; seenAt: number; tab: string; leaseAt: number; progress: TypingProgress & { at: number } }
export interface TypingMatch { mode: 'typing'; id: string; createdAt: number; modules: string[]; players: TypingPlayer[]; phase: 'preparing' | 'playing' | 'break' | 'finished' | 'cancelled'; stages: TypingStage[]; current: number; winner?: string; reason?: 'checkpoints' | 'draw' | 'surrender' | 'connection' | 'preparation'; finishedAt?: number }
export interface TypingStats { checkpoints: number; kpm: number; accuracy: number; correctWords: number; totalWords: number }
export interface PublicTyping {
  id: string; mode: 'typing'; createdAt: number; phase: TypingMatch['phase']; me: number;
  players: (DuelIdentity & { ready: boolean; connected: boolean; progress: TypingProgress; checkpoints: number; kpm: number; accuracy: number })[];
  stage: number; totalStages: number; kind: TypingStage['kind'] | null; startsAt: number; deadlineAt: number;
  /** Palavras da fase atual (só depois da largada). */ words: string[] | null;
  /** Acerto (true) ou erro (false) de cada palavra que VOCÊ já mandou nesta fase. */ myCommits: boolean[];
  /** Vencedor de cada fase já decidida (índice do jogador ou null = empate). */ checkpoints: (number | null)[];
  result: TypingStageResult | null; winner?: string; reason?: TypingMatch['reason']; stats: TypingStats[];
}
