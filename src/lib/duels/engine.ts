import { randomUUID } from 'node:crypto';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import type { LearningContent } from '@/lib/content/repository';
import { makeQuestions, publicQuestion, questionIdentity, scoreAnswer, statsFor } from './rules';
import { DUEL, JANKEN, TUG, type DuelStore, type StoredDuel, type DuelMatch, type DuelCommand, type DuelIdentity, type DuelSnapshot, type PublicMatch, type TypingMatch, type PublicTyping, type KarutaMatch, type PublicKaruta, type TugMatch, type PublicTug } from './types';
import { endKaruta, grabCard, isKaruta, KarutaError, newKarutaMatch, publicKaruta, reconcileKaruta } from './karuta';
import { advanceJanken, JankenError, pickJanken, publicJanken, startJanken } from './janken';
import { commitWord, endTyping, isTyping, newTypingMatch, publicTyping, reconcileTyping, TypingError, updateProgress } from './typing';

export class DuelError extends Error { constructor(message: string, public status = 409) { super(message); } }
export interface DuelActor extends DuelIdentity { modules: string[]; teacher?: boolean }
export const hasDuelAccess = ({ modules, teacher }: Pick<DuelActor, 'modules' | 'teacher'>) => !!teacher || modules.includes('hiragana-vogais');
const terminal = (m: DuelMatch | TypingMatch | KarutaMatch | TugMatch) => m.phase === 'finished' || m.phase === 'cancelled';

function end(match: DuelMatch, now: number, winner: number | null, reason: DuelMatch['reason']) {
  match.phase = winner === null ? 'cancelled' : 'finished'; match.winner = winner === null ? undefined : match.players[winner].id;
  match.reason = reason; match.finishedAt = now;
}

function nextRound(match: DuelMatch, now: number, content: LearningContent) {
  const startsAt = now + DUEL.countdownMs;
  const recent = match.rounds.slice(-4).flatMap(r => r.questions.map(questionIdentity));
  match.rounds.push({ number: match.rounds.length + 1, startsAt, deadlineAt: startsAt + DUEL.roundMs,
    questions: makeQuestions(content, match.modules, recent), answers: [[], []], availableAt: [startsAt, startsAt] });
  match.phase = 'playing';
}

/** Reconciliation runs on every request; no process-local timers are authoritative. */
export function reconcile(store: DuelStore, now: number, content: LearningContent) {
  store.queue = store.queue.filter(q => now - q.seenAt <= DUEL.queueMs);
  for (const match of store.matches) {
    if (terminal(match)) continue;
    if (match.mode === 'tug') { reconcileTug(match, now); continue; }
    if (isTyping(match)) { reconcileTyping(match, now); continue; }
    if (isKaruta(match)) { reconcileKaruta(match, now); continue; }
    if (match.phase === 'preparing') {
      if (now - match.createdAt >= DUEL.preparationMs) { end(match, now, null, 'preparation'); continue; }
      if (match.players.every(p => p.ready)) nextRound(match, now, content);
      continue;
    }
    const round = match.rounds.at(-1)!;
    // A terminal round already persisted wins before a later heartbeat can forfeit it.
    if (match.phase === 'results' && round.result) {
      const dead = match.players.findIndex(p => p.hp === 0);
      if (dead >= 0) { if (now >= round.result.at + DUEL.resultMs) end(match, now, 1 - dead, 'hp'); continue; }
    }
    const absent = match.players.map(p => now - p.seenAt > DUEL.absenceMs);
    if (absent.some(Boolean)) { end(match, now, absent.every(Boolean) ? null : absent[0] ? 1 : 0, 'connection'); continue; }
    if (match.phase === 'results') {
      if (now >= round.result!.at + DUEL.resultMs) nextRound(match, now, content);
      continue;
    }
    if (now >= round.deadlineAt || round.answers.every(a => a.length === DUEL.questions)) {
      const scores = round.answers.map(a => a.reduce((sum, v) => sum + v.points, 0));
      const winner = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
      // Pressão: a partir da 5ª rodada o dano cresce 25% por rodada, para o duelo nunca se arrastar entre quem não erra.
      const pressure = 1 + DUEL.pressure * Math.max(0, round.number - DUEL.pressureAfter);
      const multiplier = winner === null ? 1 : (1 + match.players[winner].wins * 0.5) * pressure;
      const base = Math.abs(scores[0] - scores[1]), damage = Math.round(base * multiplier);
      const hpBefore = match.players.map(p => p.hp);
      if (winner !== null) { match.players[1 - winner].hp = Math.max(0, match.players[1 - winner].hp - damage); match.players[winner].wins++; }
      const hpAfter = match.players.map(p => p.hp);
      round.result = { at: now + 750, scores, winner, base, multiplier, damage, effective: winner === null ? 0 : hpBefore[1 - winner] - hpAfter[1 - winner], hpBefore, hpAfter };
      match.phase = 'results';
    }
  }
}

/**
 * `receivedAt`: quando o servidor RECEBEU o comando (a primeira tentativa). Se a gravação colidir com outra e precisar ser
 * refeita, `now` avança, mas o tempo da resposta continua sendo o da chegada — colisões não podem custar pontos de rapidez.
 */
export function applyCommand(store: DuelStore, actor: DuelActor, cmd: DuelCommand, now: number, content: LearningContent, receivedAt = now) {
  reconcile(store, now, content);
  store.traffic ??= {};
  for (const [id, window] of Object.entries(store.traffic)) if (now - window.since >= 10_000) delete store.traffic[id];
  // a consulta periódica não conta no limite (e assim não precisa gravar nada quando nada mudou)
  if (cmd.action !== 'sync') {
    const traffic = store.traffic[actor.id] ??= { since: now, count: 0 };
    if (traffic.count >= 50) throw new DuelError('Muitas requisições. Aguarde alguns segundos.', 429);
    traffic.count++;
  }
  const active = store.matches.find(m => !terminal(m) && m.players.some(p => p.id === actor.id));
  const queue = store.queue.find(q => q.id === actor.id);
  if (cmd.action === 'join') {
    if (active) return;
    if (!hasDuelAccess(actor)) throw new DuelError('Conclua todas as atividades do primeiro módulo de Hiragana para desbloquear os duelos.', 403);
    if (queue && queue.tab !== cmd.tab && now - queue.leaseAt < DUEL.leaseMs) throw new DuelError('A busca está aberta em outra aba.');
    const mode = cmd.mode === 'typing' || cmd.mode === 'karuta' || cmd.mode === 'tug' ? cmd.mode : 'quiz';
    if (!queue) store.queue.push({ ...actor, joinedAt: now, seenAt: now, tab: cmd.tab, leaseAt: now, mode });
    // trocar de modo recomeça a espera (a pessoa entra no fim da fila do novo modo)
    else { if ((queue.mode ?? 'quiz') !== mode) queue.joinedAt = now; queue.modules = actor.modules; queue.teacher = actor.teacher; queue.tab = cmd.tab; queue.seenAt = now; queue.leaseAt = now; queue.mode = mode; }
    const own = store.queue.find(q => q.id === actor.id)!;
    // só forma par com quem procura o MESMO modo
    const opponent = store.queue.filter(q => q.id !== actor.id && (q.mode ?? 'quiz') === mode && hasDuelAccess(q)).sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (opponent) {
      const modules = actor.modules.filter(m => opponent.modules.includes(m));
      let match: StoredDuel;
      if (mode === 'tug') {
        const questions = makeQuestions(content, modules, [], true);
        match = { mode: 'tug', id: randomUUID(), createdAt: now, modules, players: [own, opponent].map(p => ({ id: p.id, name: p.name, avatar: p.avatar, ready: false, seenAt: now, tab: p.tab, leaseAt: now })), phase: 'preparing', startsAt: 0, deadlineAt: 0, questions, answers: [[], []], position: 0 };
      } else if (mode === 'typing' || mode === 'karuta') {
        try { match = mode === 'typing' ? newTypingMatch([own, opponent], modules, content, now) : newKarutaMatch([own, opponent], modules, content, now); }   // falha antes de tirar alguém da fila
        catch (error) { throw new DuelError(error instanceof Error ? error.message : 'Não foi possível montar a partida.'); }
      } else {
        makeQuestions(content, modules); // fail before removing either queued player
        const players = [own, opponent].map(p => ({ id: p.id, name: p.name, avatar: p.avatar, hp: DUEL.hp, wins: 0, ready: false, seenAt: now, tab: p.tab, leaseAt: now }));
        match = { id: randomUUID(), createdAt: now, modules, players, phase: 'preparing', rounds: [] };
      }
      if (own.teacher || opponent.teacher) match.practice = true;
      store.matches.push(match);
      store.queue = store.queue.filter(q => q.id !== own.id && q.id !== opponent.id);
    }
    return;
  }
  if (cmd.action === 'cancel') {
    // Match formation won the race: return that match rather than forfeit it.
    if (queue && queue.tab !== cmd.tab && now - queue.leaseAt < DUEL.leaseMs) throw new DuelError('A busca está aberta em outra aba.');
    if (queue && (queue.tab === cmd.tab || now - queue.leaseAt >= DUEL.leaseMs)) store.queue = store.queue.filter(q => q.id !== actor.id);
    return;
  }
  if (cmd.matchId && active?.id !== cmd.matchId) {
    const previous = store.matches.find(m => m.id === cmd.matchId && m.players.some(p => p.id === actor.id));
    if (!previous) throw new DuelError('Duelo não encontrado.', 404);
    if (cmd.action === 'sync') return;
    if (cmd.action === 'type' && isTyping(previous) && previous.stages.some(s => s.commits[previous.players.findIndex(p => p.id === actor.id)].some(c => c.requestId === cmd.requestId))) return;
    if ((cmd.action === 'grab' || cmd.action === 'janken') && isKaruta(previous)) return;
    if (cmd.action === 'janken' && previous.mode === 'tug') return;
    if (cmd.action === 'answer' && previous.mode === 'tug' && previous.answers[previous.players.findIndex(p => p.id === actor.id)].some(a => a.requestId === cmd.requestId && a.questionId === cmd.questionId && a.value === cmd.value)) return;
    if (cmd.action === 'answer' && previous.mode !== 'tug' && !isTyping(previous) && !isKaruta(previous) && previous.rounds.some(r => r.answers[previous.players.findIndex(p => p.id === actor.id)].some(v => v.requestId === cmd.requestId && v.questionId === cmd.questionId && v.value === cmd.value))) return;
    throw new DuelError('Esta partida já foi encerrada.');
  }
  if (!active) {
    if (queue && cmd.action === 'sync' && (queue.tab === cmd.tab || now - queue.leaseAt >= DUEL.leaseMs) && (queue.tab !== cmd.tab || now - queue.seenAt >= DUEL.heartbeatMs)) { queue.seenAt = now; queue.leaseAt = now; queue.tab = cmd.tab; }
    if (cmd.action !== 'sync') throw new DuelError('Não há uma partida ativa.');
    return;
  }
  const index = active.players.findIndex(p => p.id === actor.id), player = active.players[index];
  if (player.tab !== cmd.tab && now - player.leaseAt < DUEL.leaseMs) {
    if (cmd.action === 'sync') return;
    throw new DuelError('O duelo está sendo controlado em outra aba.');
  }
  // presença renovada a cada ~2 s na consulta periódica (não a cada consulta): menos gravações, menos colisões
  if (cmd.action !== 'sync' || player.tab !== cmd.tab || now - player.seenAt >= DUEL.heartbeatMs) { player.tab = cmd.tab; player.leaseAt = now; player.seenAt = now; }
  if (active.mode === 'tug') {
    if (cmd.action === 'leave') {
      if (active.phase === 'preparing') endTug(active, now, null, 'preparation');
      else if (now < active.deadlineAt || active.phase === 'janken') endTug(active, now, 1 - index, 'surrender');
      return;
    }
    if (cmd.action === 'ready' && active.phase === 'preparing') active.players[index].ready = true;
    if (cmd.action === 'answer') {
      const answers = active.answers[index];
      const duplicate = answers.find(a => a.requestId === cmd.requestId);
      if (duplicate) { if (duplicate.questionId === cmd.questionId && duplicate.value === cmd.value) return; throw new DuelError('Resposta duplicada inválida.'); }
      if (active.phase !== 'playing' || receivedAt < active.startsAt || receivedAt >= active.deadlineAt) throw new DuelError('A partida não está aceitando respostas.');
      const q = active.questions[answers.length];
      if (!q || q.id !== cmd.questionId || cmd.round !== 1) throw new DuelError('Responda à questão atual.');
      const correct = isAnswerCorrect(q.format, cmd.value, q.accepted);
      answers.push({ requestId: cmd.requestId, questionId: q.id, value: cmd.value, correct, points: correct ? 1 : -1, elapsedMs: 0, receivedAt });
      active.position += (index === 0 ? 1 : -1) * (correct ? 1 : -1);
      if (Math.abs(active.position) >= TUG.target) endTug(active, now, active.position > 0 ? 0 : 1, 'pull');
      else if (answers.length >= active.questions.length) active.questions.push(...makeQuestions(content, active.modules, active.questions.slice(-5).map(questionIdentity), true));
    } else if (cmd.action === 'janken') {
      reconcileTug(active, now);
      if (active.phase !== 'janken') throw new DuelError('Esta rodada não está aceitando escolhas.');
      try { pickJanken(active, index, cmd, now); }
      catch (error) { if (error instanceof JankenError) throw new DuelError(error.message, error.status); throw error; }
    } else if (cmd.action === 'type' || cmd.action === 'grab') throw new DuelError('Comando inválido para cabo de guerra.');
    reconcileTug(active, now); return;
  }
  if (isKaruta(active)) {
    if (cmd.action === 'leave') { endKaruta(active, now, active.phase === 'preparing' ? null : 1 - index, active.phase === 'preparing' ? 'preparation' : 'surrender'); return; }
    if (cmd.action === 'ready' && active.phase === 'preparing') active.players[index].ready = true;
    if (cmd.action === 'grab') {
      reconcileKaruta(active, now);   // o prazo da vez pode ter passado antes do clique chegar
      try { grabCard(active, index, cmd, now, receivedAt); }
      catch (error) { if (error instanceof KarutaError) throw new DuelError(error.message, error.status); throw error; }
    }
    if (cmd.action === 'janken') {
      reconcileKaruta(active, now);
      if (active.phase !== 'janken') throw new DuelError('Esta rodada não está aceitando escolhas.');
      try { pickJanken(active, index, cmd, now); }
      catch (error) { if (error instanceof JankenError) throw new DuelError(error.message, error.status); throw error; }
    }
    if (cmd.action === 'answer' || cmd.action === 'type') throw new DuelError('Esta partida é de karuta.');
    reconcileKaruta(active, now);
    return;
  }
  if (cmd.action === 'grab' || cmd.action === 'janken') throw new DuelError('Esta partida não é de karuta.');
  if (isTyping(active)) {
    if (cmd.action === 'leave') { endTyping(active, now, active.phase === 'preparing' ? null : 1 - index, active.phase === 'preparing' ? 'preparation' : 'surrender'); return; }
    if (cmd.action === 'ready' && active.phase === 'preparing') active.players[index].ready = true;
    if (cmd.action === 'sync') updateProgress(active, index, cmd.progress, now);
    if (cmd.action === 'type') {
      try { commitWord(active, index, cmd, now); }
      catch (error) { if (error instanceof TypingError) throw new DuelError(error.message, error.status); throw error; }
    }
    if (cmd.action === 'answer') throw new DuelError('Esta partida é uma corrida de digitação.');
    reconcileTyping(active, now);
    return;
  }
  if (cmd.action === 'type') throw new DuelError('Esta partida é de perguntas e respostas.');
  if (cmd.action === 'leave') { if (active.phase === 'results' && active.players.some(p => p.hp === 0)) return; end(active, now, active.phase === 'preparing' ? null : 1 - index, active.phase === 'preparing' ? 'preparation' : 'surrender'); return; }
  if (cmd.action === 'ready' && active.phase === 'preparing') player.ready = true;
  if (cmd.action === 'answer') {
    const round = active.rounds.find(r => r.number === cmd.round);
    if (!round) throw new DuelError('Rodada inválida.');
    const duplicate = round.answers[index].find(a => a.requestId === cmd.requestId || a.questionId === cmd.questionId);
    if (duplicate) {
      if (duplicate.requestId === cmd.requestId && duplicate.questionId === cmd.questionId && duplicate.value === cmd.value) return;
      throw new DuelError('Esta questão já foi respondida.');
    }
    if (active.phase !== 'playing' || round !== active.rounds.at(-1) || now < round.startsAt || now >= round.deadlineAt) throw new DuelError('A rodada não está aceitando respostas.');
    const q = round.questions[round.answers[index].length];
    if (!q || q.id !== cmd.questionId) throw new DuelError('Responda à questão atual.');
    const arrived = Math.max(round.availableAt[index], Math.min(now, receivedAt));
    const elapsedMs = Math.max(0, arrived - round.availableAt[index]);
    const correct = isAnswerCorrect(q.format, cmd.value, q.accepted);
    round.answers[index].push({ requestId: cmd.requestId, questionId: q.id, value: cmd.value, receivedAt: arrived, elapsedMs, correct, points: scoreAnswer(correct, elapsedMs) });
    round.availableAt[index] = now;
  }
  reconcile(store, now, content);
}

export function snapshot(store: DuelStore, userId: string, tab: string, now: number, version: number, local: boolean, matchId?: string): DuelSnapshot {
  const own = store.queue.find(q => q.id === userId);
  const matches = store.matches.filter(m => m.players.some(p => p.id === userId));
  const match = matchId ? matches.find(m => m.id === matchId) : matches.find(m => !terminal(m));
  let tug: PublicTug | null = null;
  let view: PublicMatch | null = null, typing: PublicTyping | null = null, karuta: PublicKaruta | null = null;
  let controller = !own || own.tab === tab || now - own.leaseAt >= DUEL.leaseMs;
  if (match && match.mode === 'tug') {
    const me = match.players.findIndex(p => p.id === userId), answered = match.answers[me].length;
    controller = match.players[me].tab === tab || now - match.players[me].leaseAt >= DUEL.leaseMs;
    tug = {
      id: match.id, mode: 'tug', createdAt: match.createdAt, phase: match.phase, me,
      players: match.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, ready: p.ready, connected: now - p.seenAt < 6000 })),
      startsAt: match.startsAt, deadlineAt: match.deadlineAt, position: match.position,
      answered, myAnswers: match.answers[me].map(a => a.correct),
      question: controller && match.phase === 'playing' && now >= match.startsAt && now < match.deadlineAt ? publicQuestion(match.questions[answered]) : null,
      winner: match.winner, reason: match.reason, finishedAt: match.finishedAt,
      janken: publicJanken(match, me),
      ...(match.phase === 'finished' || match.phase === 'janken' ? { tally: match.answers.map(list => ({ correct: list.filter(a => a.correct).length, wrong: list.filter(a => !a.correct).length })) } : {}),
    };
  } else if (match && isKaruta(match)) {
    const me = match.players.findIndex(p => p.id === userId);
    controller = match.players[me].tab === tab || now - match.players[me].leaseAt >= DUEL.leaseMs;
    karuta = publicKaruta(match, me, now, controller);
  } else if (match && isTyping(match)) {
    const me = match.players.findIndex(p => p.id === userId);
    controller = match.players[me].tab === tab || now - match.players[me].leaseAt >= DUEL.leaseMs;
    typing = publicTyping(match, me, now, controller);
  } else if (match) {
    const me = match.players.findIndex(p => p.id === userId), round = match.rounds.at(-1);
    controller = match.players[me].tab === tab || now - match.players[me].leaseAt >= DUEL.leaseMs;
    const answered = round?.answers[me].length ?? 0;
    view = { id: match.id, createdAt: match.createdAt, modules: match.modules, phase: match.phase, me,
      players: match.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, hp: p.hp, multiplier: 1 + p.wins * .5, ready: p.ready, connected: now - p.seenAt < 6000 })),
      round: round?.number ?? 0, startsAt: round?.startsAt ?? 0, deadlineAt: round?.deadlineAt ?? 0, answered, myAnswers: round?.answers[me].map(a => a.correct) ?? [],
      question: controller && match.phase === 'playing' && round && now >= round.startsAt && now < round.deadlineAt && answered < DUEL.questions ? publicQuestion(round.questions[answered]) : null,
      result: round?.result ?? null, winner: match.winner, reason: match.reason, stats: [statsFor(match, 0, now), statsFor(match, 1, now)] };
    // Stats reveal partial results; only publish them after the entire match.
    if (!terminal(match)) view.stats = [];
  }
  return { serverNow: now, version, local, queueSince: own?.joinedAt ?? null, queueMode: own ? own.mode ?? 'quiz' : undefined, match: view, typing, karuta, tug, controller, practice: match?.practice };
}

function endTug(match: TugMatch, now: number, winner: number | null, reason: TugMatch['reason']) {
  match.phase = winner === null && reason !== 'draw' ? 'cancelled' : 'finished'; match.winner = winner === null ? undefined : match.players[winner].id; match.reason = reason; match.finishedAt = now;
}
function reconcileTug(match: TugMatch, now: number) {
  if (terminal(match)) return;
  if (match.phase === 'preparing') {
    if (now - match.createdAt >= DUEL.preparationMs) endTug(match, now, null, 'preparation');
    else if (match.players.every(p => p.ready)) { match.phase = 'playing'; match.startsAt = now + DUEL.countdownMs; match.deadlineAt = match.startsAt + TUG.durationMs; }
    return;
  }
  if (match.phase === 'janken') {
    const absent = match.players.map(p => now - p.seenAt > DUEL.absenceMs);
    if (absent.some(Boolean)) { endTug(match, now, absent.every(Boolean) ? null : absent[0] ? 1 : 0, 'connection'); return; }
    const done = advanceJanken(match, now);
    if (done) endTug(match, done.at, done.winner, 'janken');
    return;
  }
  if (now >= match.deadlineAt) {
    // Give pre-deadline commands a short window to retry a contested database write.
    // No new answer or forfeit can change the result once the clock reaches zero.
    if (now >= match.deadlineAt + TUG.settleMs) {
      // Corda no centro: o desempate é o jo-ken-pô, como em todos os duelos.
      if (match.position === 0) { startJanken(match, now + JANKEN.introMs); match.phase = 'janken'; return; }
      endTug(match, match.deadlineAt, match.position > 0 ? 0 : 1, 'time');
    }
    return;
  }
  const absent = match.players.map(p => now - p.seenAt > DUEL.absenceMs);
  if (absent.some(Boolean)) endTug(match, now, absent.every(Boolean) ? null : absent[0] ? 1 : 0, 'connection');
}
