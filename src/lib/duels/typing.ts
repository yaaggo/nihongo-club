import { randomUUID } from 'node:crypto';
import type { LearningContent } from '@/lib/content/repository';
import { DUEL, TYPING, type PublicTyping, type QueueEntry, type TypingMatch, type TypingProgress, type TypingStage, type TypingStats } from './types';

/**
 * KanaClimb — corrida de digitação. Só usa o que OS DOIS já sabem: palavras dos módulos concluídos em comum e, quando
 * houver, frases de exemplo escritas só com kana que ambos aprenderam. Cada fase é um checkpoint da subida do Fuji.
 */

const PUNCTUATION = /[。、！？!?.,「」『』…・]/g;
const SPACES = /[\s　]+/;

/** Kana que se escreve com o conjunto aprendido ("きょ" conta き e ょ). */
export function knownKana(content: LearningContent, modules: string[]): Set<string> {
  const allowed = new Set(modules);
  const kana = new Set<string>();
  for (const character of content.CHARACTERS) if (allowed.has(character.module_id)) for (const c of character.japanese_character) kana.add(c);
  return kana;
}

/** Banco da corrida: palavras e frases (em pedaços separados por espaço) escritas só com kana conhecidos. */
export function typingBank(content: LearningContent, modules: string[]): { words: string[]; sentences: string[][] } {
  const allowed = new Set(modules), kana = knownKana(content, modules);
  const writable = (text: string) => text.length > 0 && text.length <= TYPING.maxWordLength && [...text].every((c) => kana.has(c));
  const words = [...new Set(content.WORDS.filter((w) => allowed.has(w.module_id)).map((w) => w.kana.trim()).filter(writable))];
  const sentences = new Map<string, string[]>();
  for (const word of content.WORDS) {
    if (!allowed.has(word.module_id) || !word.example?.japanese) continue;
    const parts = word.example.japanese.replace(PUNCTUATION, ' ').split(SPACES).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && parts.length <= 8 && parts.every(writable)) sentences.set(parts.join(' '), parts);
  }
  return { words, sentences: [...sentences.values()] };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** As cinco fases, em ordem aleatória: palavras sorteadas (sem repetir enquanto houver) e, se possível, algumas frases. */
export function makeTypingStages(content: LearningContent, modules: string[], random: () => number = Math.random): Pick<TypingStage, 'kind' | 'words'>[] {
  const { words, sentences } = typingBank(content, modules);
  if (words.length < 3) throw new Error('Ainda não há palavras suficientes em comum para a corrida.');
  let deck: string[] = [];
  const draw = (avoid: Set<string>) => {
    if (!deck.length) deck = shuffled(words, random);
    let index = deck.findIndex((w) => !avoid.has(w));
    if (index < 0) index = 0;
    return deck.splice(index, 1)[0];
  };
  const sentenceDeck = shuffled(sentences, random);
  return Array.from({ length: TYPING.stages }, () => {
    if (sentenceDeck.length && random() < TYPING.sentenceChance) {
      const parts = [...sentenceDeck.pop()!];
      // frase curta ganha palavras soltas para a fase ter um tamanho parecido com as outras
      const used = new Set(parts);
      while (parts.length < 4) { const word = draw(used); used.add(word); parts.push(word); }
      return { kind: 'sentence' as const, words: parts };
    }
    const used = new Set<string>();
    return { kind: 'words' as const, words: Array.from({ length: TYPING.wordsPerStage }, () => { const word = draw(used); used.add(word); return word; }) };
  });
}

export function newTypingMatch(players: QueueEntry[], modules: string[], content: LearningContent, now: number): TypingMatch {
  const stages = makeTypingStages(content, modules);
  return {
    mode: 'typing', id: randomUUID(), createdAt: now, modules, current: 0, phase: 'preparing',
    players: players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, ready: false, seenAt: now, tab: p.tab, leaseAt: now, progress: { stage: 1, word: 0, chars: 0, at: now } })),
    stages: stages.map((s, i) => ({ ...s, number: i + 1, startsAt: 0, deadlineAt: 0, commits: [[], []], finishedAt: [null, null] })),
  };
}

const terminal = (m: TypingMatch) => m.phase === 'finished' || m.phase === 'cancelled';

function startStage(match: TypingMatch, index: number, startsAt: number) {
  const stage = match.stages[index];
  match.current = index; match.phase = 'playing';
  stage.startsAt = startsAt; stage.deadlineAt = startsAt + TYPING.stageMs;
  for (const player of match.players) player.progress = { stage: stage.number, word: 0, chars: 0, at: startsAt };
}

/** Tempo da fase com penalidades (null = não terminou). */
export function stageTimes(stage: TypingStage): (number | null)[] {
  return [0, 1].map((i) => stage.finishedAt[i] === null ? null : stage.finishedAt[i]! - stage.startsAt + stage.commits[i].filter((c) => !c.correct).length * TYPING.wrongPenaltyMs);
}

/** Vencedor da fase: menor tempo entre quem terminou; se ninguém terminou, mais palavras certas; empate → ninguém. */
export function stageWinner(stage: TypingStage): number | null {
  const [a, b] = stageTimes(stage);
  if (a !== null && b !== null) return a === b ? null : a < b ? 0 : 1;
  if (a !== null) return 0;
  if (b !== null) return 1;
  const correct = stage.commits.map((c) => c.filter((v) => v.correct).length);
  return correct[0] === correct[1] ? null : correct[0] > correct[1] ? 0 : 1;
}

function resolveStage(match: TypingMatch, now: number) {
  const stage = match.stages[match.current];
  stage.result = {
    at: now + 600, winner: stageWinner(stage), times: stageTimes(stage),
    correct: stage.commits.map((c) => c.filter((v) => v.correct).length), wrong: stage.commits.map((c) => c.filter((v) => !v.correct).length),
  };
  match.phase = 'break';
}

function finish(match: TypingMatch, now: number) {
  const wins = [0, 1].map((i) => match.stages.filter((s) => s.result?.winner === i).length);
  let winner: number | null = wins[0] === wins[1] ? null : wins[0] > wins[1] ? 0 : 1;
  if (winner === null) {
    // desempate: menor tempo somado nas fases que os dois terminaram
    const total = [0, 1].map((i) => match.stages.reduce((sum, s) => sum + (s.result?.times[i] ?? TYPING.stageMs * 2), 0));
    winner = total[0] === total[1] ? null : total[0] < total[1] ? 0 : 1;
  }
  match.phase = 'finished'; match.finishedAt = now;
  match.winner = winner === null ? undefined : match.players[winner].id;
  match.reason = winner === null ? 'draw' : 'checkpoints';
}

export function endTyping(match: TypingMatch, now: number, winner: number | null, reason: TypingMatch['reason']) {
  match.phase = winner === null ? 'cancelled' : 'finished'; match.winner = winner === null ? undefined : match.players[winner].id;
  match.reason = reason; match.finishedAt = now;
}

/** Reconciliação a cada requisição (sem timers no servidor), como no duelo de perguntas. */
export function reconcileTyping(match: TypingMatch, now: number) {
  if (terminal(match)) return;
  if (match.phase === 'preparing') {
    if (now - match.createdAt >= DUEL.preparationMs) { endTyping(match, now, null, 'preparation'); return; }
    if (match.players.every((p) => p.ready)) startStage(match, 0, now + TYPING.countdownMs);
    return;
  }
  const absent = match.players.map((p) => now - p.seenAt > DUEL.absenceMs);
  if (absent.some(Boolean)) { endTyping(match, now, absent.every(Boolean) ? null : absent[0] ? 1 : 0, 'connection'); return; }
  // uma fase pode ter acabado e a pausa também, se ninguém consultou nesse meio-tempo: avança quantas precisar
  for (let guard = 0; guard < TYPING.stages * 2; guard++) {
    const stage = match.stages[match.current];
    if (match.phase === 'playing') {
      const allDone = stage.finishedAt.every((f) => f !== null);
      if (now >= stage.deadlineAt || allDone) { resolveStage(match, Math.min(now, allDone ? Math.max(...stage.finishedAt.map((f) => f!)) : stage.deadlineAt)); continue; }
      return;
    }
    if (match.phase === 'break') {
      const next = stage.result!.at + TYPING.breakMs;
      if (now < next) return;
      // três fases vencidas já decidem a subida (o outro não alcança mais): termina sem jogar as que sobraram
      const decided = [0, 1].some((i) => match.stages.filter((s) => s.result?.winner === i).length >= TYPING.winsNeeded);
      if (decided || match.current + 1 >= match.stages.length) { finish(match, now); return; }
      startStage(match, match.current + 1, next);
      continue;
    }
    return;
  }
}

export class TypingError extends Error { constructor(message: string, public status = 409) { super(message); } }

/** Uma palavra enviada (com espaço/Enter). Não dá para corrigir depois: a próxima palavra começa na hora. */
export function commitWord(match: TypingMatch, index: number, cmd: { stage: number; index: number; requestId: string; value: string }, now: number) {
  const stage = match.stages[match.current];
  const commits = stage.commits[index];
  const duplicate = match.stages.some((s) => s.commits[index].some((c) => c.requestId === cmd.requestId));
  if (duplicate) return;
  if (match.phase !== 'playing' || stage.number !== cmd.stage || now < stage.startsAt || now >= stage.deadlineAt) throw new TypingError('A fase não está aceitando palavras.');
  if (cmd.index !== commits.length || cmd.index >= stage.words.length) throw new TypingError('Envie a palavra atual.');
  const target = stage.words[cmd.index], value = cmd.value.replace(SPACES, '').trim();
  // Proteção simples contra digitação automática: mais rápido que ~45 ms por kana não é humano. Conta o RITMO ACUMULADO
  // da fase (todos os kana até aqui ÷ tempo desde a largada), não o intervalo entre duas palavras: com a rede lenta,
  // palavras enfileiradas no navegador chegam juntas ao servidor e isso não pode virar erro.
  const kanaSoFar = stage.words.slice(0, cmd.index + 1).reduce((sum, word) => sum + [...word].length, 0);
  const tooFast = now - stage.startsAt < kanaSoFar * TYPING.minMsPerKana;
  commits.push({ requestId: cmd.requestId, index: cmd.index, value: value.slice(0, TYPING.maxWordLength), correct: !tooFast && value === target, at: now });
  match.players[index].progress = { stage: stage.number, word: commits.length, chars: 0, at: now };
  if (commits.length === stage.words.length) stage.finishedAt[index] = now;
}

/** Posição do cursor (vem junto da consulta periódica). Só vale para a palavra em que a pessoa realmente está. */
export function updateProgress(match: TypingMatch, index: number, progress: TypingProgress | undefined, now: number) {
  if (!progress || match.phase !== 'playing') return;
  const stage = match.stages[match.current], word = stage.commits[index].length;
  if (progress.stage !== stage.number || progress.word !== word || word >= stage.words.length) return;
  const chars = Math.max(0, Math.min([...stage.words[word]].length + 2, Math.floor(Number(progress.chars) || 0)));
  match.players[index].progress = { stage: stage.number, word, chars, at: now };
}

export function typingStats(match: TypingMatch, index: number): TypingStats {
  const played = match.stages.filter((s) => s.startsAt > 0);
  const commits = played.flatMap((s) => s.commits[index]);
  const correct = commits.filter((c) => c.correct);
  const kana = played.reduce((sum, s) => sum + s.commits[index].filter((c) => c.correct).reduce((n, c) => n + [...s.words[c.index]].length, 0), 0);
  // Tempo ativo: da largada ao fim da fase + a penalidade de cada palavra errada (a errada também não soma kana).
  const ms = played.reduce((sum, s) => sum + Math.max(0, (s.finishedAt[index] ?? s.result?.at ?? s.deadlineAt) - s.startsAt) + s.commits[index].filter((c) => !c.correct).length * TYPING.wrongPenaltyMs, 0);
  return {
    checkpoints: match.stages.filter((s) => s.result?.winner === index).length,
    kpm: ms > 0 ? Math.round(kana / (ms / 60_000)) : 0,
    accuracy: commits.length ? Math.round(correct.length / commits.length * 100) : 0,
    correctWords: correct.length, totalWords: played.reduce((sum, s) => sum + s.words.length, 0),
  };
}

export function publicTyping(match: TypingMatch, me: number, now: number, controller: boolean): PublicTyping {
  const stage = match.stages[match.current];
  const started = match.phase !== 'preparing' && now >= stage.startsAt;
  const stats = [typingStats(match, 0), typingStats(match, 1)];
  return {
    id: match.id, mode: 'typing', createdAt: match.createdAt, phase: match.phase, me,
    players: match.players.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, ready: p.ready, connected: now - p.seenAt < 6000,
      progress: { stage: p.progress.stage, word: p.progress.word, chars: p.progress.chars }, checkpoints: stats[i].checkpoints, kpm: stats[i].kpm, accuracy: stats[i].accuracy })),
    stage: stage.number, totalStages: match.stages.length, kind: started ? stage.kind : null,
    startsAt: stage.startsAt, deadlineAt: stage.deadlineAt,
    words: controller && started ? [...stage.words] : null,
    myCommits: stage.commits[me].map((c) => c.correct),
    checkpoints: match.stages.filter((s) => s.result).map((s) => s.result!.winner),
    result: stage.result ?? null, winner: match.winner, reason: match.reason,
    // estatísticas completas só no fim (durante a corrida bastam checkpoints e kana/min dos placares)
    stats: terminal(match) ? stats : [],
  };
}

export const isTyping = (m: { mode?: string }): m is TypingMatch => m.mode === 'typing';
