import type { ClientQuestion, GeneratedQuestion } from '@/lib/exercises/generator';

export const DUEL = { hp: 1000, questions: 5, roundMs: 60_000, countdownMs: 4000, resultMs: 5500, preparationMs: 15_000, absenceMs: 60_000, basePoints: 200, speedPoints: 70, speedWindowMs: 6000, pressure: 0.25, pressureAfter: 4, queueMs: 12_000, leaseMs: 5000 } as const;
export interface DuelIdentity { id: string; name: string; avatar: string | null }
export interface DuelPlayer extends DuelIdentity { hp: number; wins: number; ready: boolean; seenAt: number; tab: string; leaseAt: number }
export interface DuelAnswer { requestId: string; questionId: string; value: string; correct: boolean; points: number; elapsedMs: number; receivedAt: number }
export interface RoundResult { at: number; scores: number[]; winner: number | null; base: number; multiplier: number; damage: number; effective: number; hpBefore: number[]; hpAfter: number[] }
export interface DuelRound { number: number; startsAt: number; deadlineAt: number; questions: GeneratedQuestion[]; answers: DuelAnswer[][]; availableAt: number[]; result?: RoundResult }
export interface DuelMatch { id: string; createdAt: number; modules: string[]; players: DuelPlayer[]; phase: 'preparing' | 'playing' | 'results' | 'finished' | 'cancelled'; rounds: DuelRound[]; winner?: string; reason?: 'hp' | 'surrender' | 'connection' | 'preparation'; finishedAt?: number }
export interface QueueEntry extends DuelIdentity { modules: string[]; joinedAt: number; seenAt: number; tab: string; leaseAt: number }
export interface DuelStore { queue: QueueEntry[]; matches: DuelMatch[]; traffic?: Record<string, { since: number; count: number }> }
export interface DuelStats { rounds: number; correct: number; total: number; accuracy: number; averageMs: number | null; damage: number; multiplier: number }
export interface PublicMatch { id: string; createdAt: number; modules: string[]; phase: DuelMatch['phase']; players: (DuelIdentity & { hp: number; multiplier: number; ready: boolean; connected: boolean })[]; me: number; round: number; startsAt: number; deadlineAt: number; answered: number; /** Acerto (true) ou erro (false) de cada resposta SUA na rodada atual, em ordem. Nunca traz a alternativa certa nem nada do adversário. */ myAnswers: boolean[]; question: ClientQuestion | null; result: RoundResult | null; winner?: string; reason?: DuelMatch['reason']; stats: DuelStats[] }
export interface DuelSnapshot { serverNow: number; version: number; local: boolean; queueSince: number | null; match: PublicMatch | null; controller: boolean }
export type DuelCommand = { action: 'sync' | 'join' | 'cancel' | 'ready' | 'leave'; tab: string; matchId?: string } | { action: 'answer'; tab: string; matchId: string; round: number; questionId: string; requestId: string; value: string };
