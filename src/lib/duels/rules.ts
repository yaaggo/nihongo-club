import { randomUUID } from 'node:crypto';
import { generateExerciseQuestions, type GeneratedQuestion, type ClientQuestion } from '@/lib/exercises/generator';
import type { LearningContent } from '@/lib/content/repository';
import { DUEL, type DuelMatch, type DuelStats } from './types';

/** Acerto vale a base mais um bônus de rapidez que zera em 6 s: responder rápido pesa mais, e rodadas entre quem não erra se decidem mais cedo. */
export function scoreAnswer(correct: boolean, elapsedMs: number) {
  return correct ? DUEL.basePoints + Math.round(DUEL.speedPoints * Math.max(0, 1 - Math.max(0, elapsedMs) / DUEL.speedWindowMs)) : 0;
}

export function questionIdentity(q: GeneratedQuestion): string {
  return JSON.stringify([q.kind, q.prompt, q.audioPrompt ?? '', q.connections
    ? [q.connections.requiredPairs, q.connections.tiles.map(t => `${t.script}:${t.text}`).sort()]
    : [...q.accepted].sort()]);
}

/** Explicit allowlist: the ordinary serializer contains offline answer verifiers. */
export function publicQuestion(q: GeneratedQuestion): ClientQuestion {
  return { id: q.id, kind: q.kind, difficulty: q.difficulty, format: q.format, prompt: q.prompt, promptSubtext: q.promptSubtext,
    type: q.type, options: [...q.options], ...(q.keyboard ? { keyboard: [...q.keyboard] } : {}), audioPrompt: q.audioPrompt, ...(q.audioParts ? { audioParts: [...q.audioParts] } : {}),
    ...(q.wordSearch ? { wordSearch: { size: q.wordSearch.size, cells: [...q.wordSearch.cells], words: q.wordSearch.words.map(w => ({ ...w })) } } : {}),
    ...(q.connections ? { connections: { tiles: q.connections.tiles.map(t => ({...t})), requiredPairs: q.connections.requiredPairs, pairHashes: [] } } : {}) };
}

export function makeQuestions(content: LearningContent, modules: string[], recent: string[] = [], fastOnly = false): GeneratedQuestion[] {
  const allowed = new Set(modules);
  const characters = content.CHARACTERS.filter(c => allowed.has(c.module_id));
  const kana = new Set(characters.map(c => c.japanese_character));
  const words = content.WORDS.filter(w => allowed.has(w.module_id) && [...w.kana].every(c => kana.has(c)));
  const candidates = new Map<string, GeneratedQuestion>();
  const settings = {
    modules: content.MODULES.filter(m => allowed.has(m.id)),
    connections: fastOnly ? false as const : { requiredPairs: 3, tileCount: 12 },
    wordSearch: fastOnly ? false as const : { words: 3 },
  };
  // Draw a broad existing mixed bank, then randomize it without quotas on kind/format.
  for (let batch = 0; batch < 3; batch++) {
    for (const q of generateExerciseQuestions('mixed', 36, characters, words, settings)) {
      if (!fastOnly || q.format === 'choice' || q.format === 'typed') candidates.set(questionIdentity(q), q);
    }
  }
  const pool = [...candidates.entries()];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const seen = new Set(recent);
  const ordered = [...pool.filter(([key]) => !seen.has(key)), ...pool.filter(([key]) => seen.has(key))];
  if (ordered.length < DUEL.questions) throw new Error('Não há cinco questões distintas disponíveis no conteúdo compartilhado.');
  return ordered.slice(0, DUEL.questions).map(([, q]) => ({ ...q, id: randomUUID() }));
}

export function statsFor(match: DuelMatch, index: number, now = Date.now()): DuelStats {
  const rounds = match.rounds.filter(r => r.startsAt > 0 && r.startsAt <= (match.finishedAt ?? now));
  const answers = rounds.flatMap(r => r.answers[index]);
  const correct = answers.filter(a => a.correct).length;
  const total = rounds.length * DUEL.questions;
  const wins = rounds.filter(r => r.result?.winner === index);
  return { rounds: rounds.length, correct, total, accuracy: total ? Math.round(correct / total * 100) : 0,
    averageMs: answers.length ? Math.round(answers.reduce((sum, a) => sum + a.elapsedMs, 0) / answers.length) : null,
    damage: wins.reduce((sum, r) => sum + r.result!.effective, 0), multiplier: Math.max(1, ...wins.map(r => r.result!.multiplier)) };
}
