import { supabase } from '@/lib/db/client';
import { getContent, type LearningContent } from '@/lib/content/repository';
import { getUserJourneySnapshot } from '@/lib/journey/service';
import { isAdministrator } from '@/lib/auth/admin';
import { isTeacher } from '@/lib/auth/roles';
import { getProfileById } from '@/lib/db';
import type { SessionUser } from '@/types';
import { applyCommand, reconcile, DuelError, hasDuelAccess, snapshot, type DuelActor } from './engine';
import { makeTypingStages } from './typing';
import { DUEL, type DuelCommand, type DuelStore } from './types';

const memory = globalThis as typeof globalThis & { __nihongoDuels?: { version: number; state: DuelStore } };
function localStore() { return memory.__nihongoDuels ??= { version: 0, state: { queue: [], matches: [] } }; }
const localResults = new Map<string, { finishedAt: number; winner?: string; participants: string[]; practice?: boolean }>();

export function localDuelActivity(userId: string) {
  return [...localResults.values()].filter(({ participants }) => participants.includes(userId));
}
const localTestPlayer = (user: Pick<SessionUser, 'username'> | null) =>
  process.env.NODE_ENV === 'development' && !supabase && !!user && (isAdministrator(user) || user.username.toLowerCase() === 'teste');

function availableModules(content: LearningContent) {
  return content.MODULES.filter(m => m.is_available && content.STAGES.some(s => s.id === m.stage_id && s.is_available)).map(m => m.id);
}

export async function completedDuelModules(userId: string, content: LearningContent) {
  const {configs,completed}=await getUserJourneySnapshot(userId,content);
  return [...configs].filter(([id,config])=>config.steps.length&&config.steps.every(step=>completed.get(id)?.has(step.key))).map(([id])=>id);
}

export async function canDuel(user: SessionUser) {
  if (localTestPlayer(user)) return true;
  if (isAdministrator(user)) return false;
  if (isTeacher(user)) return true;
  return (await completedDuelModules(user.id, await getContent())).includes('hiragana-vogais');
}

function duelModules(user: SessionUser, content: LearningContent) {
  return isTeacher(user) || localTestPlayer(user) ? availableModules(content) : completedDuelModules(user.id, content);
}

export async function duelRequest(user: SessionUser, command: DuelCommand) {
  if (isAdministrator(user) && !localTestPlayer(user)) throw new DuelError('Contas administrativas não participam de duelos.', 403);
  const content = await getContent();
  const actor: DuelActor = { id: user.id, name: user.display_name || user.username, avatar: user.avatar_url, teacher: isTeacher(user),
    modules: command.action === 'join' ? await duelModules(user, content) : [] };
  let receivedAt: number | undefined;
  for (let retry = 0; retry < 12; retry++) {
    let version: number, state: DuelStore, now: number;
    if (supabase) {
      const { data, error } = await supabase.rpc('read_duel_state');
      if (error || !data) throw new DuelError('Duelos temporariamente indisponíveis. Tente novamente em instantes.', 503);
      ({ version, state, now } = data as { version: number; state: DuelStore; now: number });
    } else { const local = localStore(); version = local.version; state = structuredClone(local.state); now = Date.now(); }
    receivedAt ??= now;   // a chegada do comando é a da primeira tentativa (ver applyCommand)
    const original = JSON.stringify(state);
    if (command.action === 'join') {
      // Revalidate the waiting opponent too: journey configuration may change in the queue.
      await Promise.all(state.queue.map(async entry => {
        const queuedUser = await getProfileById(entry.id);
        if (!queuedUser || (isAdministrator(queuedUser) && !localTestPlayer(queuedUser))) {
          entry.teacher = false;
          entry.modules = [];
          return;
        }
        entry.teacher = isTeacher(queuedUser);
        entry.modules = await duelModules(queuedUser, content);
      }));
      state.queue = state.queue.filter(hasDuelAccess);
    }
    // Finished records are archived by the database commit; keep recent sessions for reload.
    // Encerradas saem do coordenador em 2 min (já estão no arquivo `duel_results`, que a página lê ao reabrir).
    // Antes ficavam 24 h: o documento crescia a cada duelo e toda resposta lia e gravava tudo.
    state.matches = state.matches.filter(m => !m.finishedAt || now - m.finishedAt < DUEL.keepFinishedMs);
    // Read archived match only for its authenticated participant; no public record API.
    if (command.matchId && !state.matches.some(m => m.id === command.matchId) && supabase) {
      const { data, error } = await supabase.from('duel_results').select('summary').eq('id', command.matchId).contains('participant_ids', [user.id]).maybeSingle();
      if (error) throw new DuelError('Não foi possível recuperar o duelo.', 503);
      if (data) state.matches.push(data.summary as DuelStore['matches'][number]);
    }
    let rejected: DuelError | undefined;
    // A failed action must still persist deadline reconciliation, without partial action effects.
    const before = structuredClone(state);
    try { applyCommand(state, actor, command, now, content, receivedAt); }
    catch (error) {
      if (!(error instanceof DuelError)) throw error;
      rejected = error; state = before;
      reconcile(state, now, content);
    }
    // nada mudou (consulta sem novidade): não grava, só responde — sem disputar a vez com as respostas do outro
    if (JSON.stringify(state) === original) {
      if (rejected) throw rejected;
      return snapshot(state, user.id, command.tab, now, version, !supabase, command.matchId);
    }
    let committed: boolean;
    if (supabase) {
      const { data, error } = await supabase.rpc('commit_duel_state', { p_version: version, p_state: state });
      if (error) throw new DuelError('Não foi possível salvar o duelo. Tente novamente.', 503);
      committed = data === true;
    } else {
      const local = localStore(); committed = local.version === version;
      if (committed) {
        local.state = state;
        local.version++;
        for (const match of state.matches) {
          if (match.phase !== 'finished' || !match.finishedAt || localResults.has(match.id)) continue;
          localResults.set(match.id, { finishedAt: match.finishedAt, winner: match.winner, participants: match.players.map(({ id }) => id), practice: match.practice });
        }
      }
    }
    if (committed) {
      if (rejected) throw rejected;
      return snapshot(state, user.id, command.tab, now, version + 1, !supabase, command.matchId);
    }
  }
  throw new DuelError('O duelo está ocupado. Tente novamente.', 503);
}

export async function duelWins(userId: string): Promise<number> {
  if (!supabase) return localDuelActivity(userId).filter(m => !m.practice && m.winner === userId).length;
  const { count, error } = await supabase.from('duel_results').select('id', { count: 'exact', head: true }).eq('is_practice', false).eq('winner_id', userId);
  // Other pages must continue working before the additive migration is deployed.
  if (error) return 0;
  return count ?? 0;
}

/** Vitórias e derrotas de todos os jogadores (para o ranking de Duelo). Empate e partida cancelada não contam. */
export async function duelRecords(): Promise<Map<string, { wins: number; losses: number }>> {
  const records = new Map<string, { wins: number; losses: number }>();
  const add = (id: string, key: 'wins' | 'losses') => { const r = records.get(id) ?? { wins: 0, losses: 0 }; r[key]++; records.set(id, r); };
  const count = (winner: string | null, participants: string[]) => {
    if (!winner) return;
    add(winner, 'wins');
    for (const id of participants) if (id !== winner) add(id, 'losses');
  };
  if (!supabase) {
    for (const result of localResults.values()) if (!result.practice) count(result.winner ?? null, result.participants);
    return records;
  }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.rpc('get_duel_record_totals').order('user_id').range(from,from+999);
    if (error) throw new Error('Não foi possível carregar o ranking de duelos.');
    for (const row of (data ?? []) as {user_id:string;wins:number;losses:number}[]) records.set(row.user_id,{wins:Number(row.wins),losses:Number(row.losses)});
    if ((data?.length ?? 0) < 1000) break;
  }
  return records;
}

/** Derrotas: duelos terminados com vencedor em que o jogador participou e não ganhou (empate/cancelado não contam). */
export async function duelLosses(userId: string): Promise<number> {
  if (!supabase) return localDuelActivity(userId).filter(m => !m.practice && m.winner && m.winner !== userId).length;
  const { count, error } = await supabase.from('duel_results').select('id', { count: 'exact', head: true }).eq('is_practice', false).contains('participant_ids', [userId]).not('winner_id', 'is', null).neq('winner_id', userId);
  if (error) return 0;
  return count ?? 0;
}

/** Duelo ainda em andamento do jogador (para voltar a ele pelo início). Nunca derruba a página se o banco falhar. */
export async function activeDuel(userId: string): Promise<{ id: string; opponent: string; phase: DuelStore['matches'][number]['phase'] } | null> {
  try {
    const content = await getContent();
    let state: DuelStore, now: number;
    if (supabase) {
      const { data, error } = await supabase.rpc('read_duel_state');
      if (error || !data) return null;
      ({ state, now } = data as { state: DuelStore; now: number });
    } else { state = structuredClone(localStore().state); now = Date.now(); }
    reconcile(state, now, content);
    const match = state.matches.find(m => m.phase !== 'finished' && m.phase !== 'cancelled' && m.players.some(p => p.id === userId));
    if (!match) return null;
    return { id: match.id, opponent: match.players.find(p => p.id !== userId)?.name ?? 'adversário', phase: match.phase };
  } catch { return null; }
}

/** Treino do KanaClimb (sozinho): as cinco fases montadas com os módulos que a PRÓPRIA pessoa concluiu. */
export async function typingPractice(user: SessionUser) {
  if (isAdministrator(user) && !localTestPlayer(user)) throw new DuelError('Esta conta não participa de duelos.', 403);
  const content = await getContent();
  const modules = await duelModules(user, content);
  if (!hasDuelAccess({ modules, teacher: isTeacher(user) })) throw new DuelError('Conclua todas as atividades do primeiro módulo de Hiragana para treinar.', 403);
  try { return { stages: makeTypingStages(content, modules) }; }
  catch (error) { throw new DuelError(error instanceof Error ? error.message : 'Não foi possível montar o treino.'); }
}
