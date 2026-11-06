import { supabase } from '@/lib/db/client';
import { classify } from './config';
import { getGlobalRanking } from './service';

export interface PendingRankUp { from: number; to: number }
const local = globalThis as typeof globalThis & { __nihongoRankSeen?: Map<string, number> };

async function currentIndex(userId: string) {
  const { personal } = await getGlobalRanking(userId);
  return classify(personal?.total_rp ?? 0, personal?.education).current.index;
}
async function readSeen(userId: string): Promise<number | null> {
  if (!supabase) return local.__nihongoRankSeen?.get(userId) ?? null;
  const { data, error } = await supabase.from('profile_rank_seen').select('rank_index').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Não foi possível ler o último elo visto.');
  return data ? Number(data.rank_index) : null;
}
async function writeSeen(userId: string, index: number) {
  if (!supabase) { (local.__nihongoRankSeen ??= new Map()).set(userId, index); return; }
  const { error } = await supabase.from('profile_rank_seen').upsert({ user_id: userId, rank_index: index, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new Error('Não foi possível guardar o último elo visto.');
}

/**
 * Subida de elo ainda não comemorada. O "último elo visto" guarda o MAIOR elo já mostrado: só um novo recorde dispara a tela
 * (voltar a um elo perdido por revisão não comemora de novo). Na primeira consulta de uma conta, apenas registra o ponto de partida.
 */
export async function pendingRankUp(userId: string): Promise<PendingRankUp | null> {
  const [current, seen] = await Promise.all([currentIndex(userId), readSeen(userId)]);
  if (seen === null) { await writeSeen(userId, current); return null; }
  return current > seen ? { from: seen, to: current } : null;
}

/** Marca a subida como vista (nunca além do elo atual, para um pedido forjado não "queimar" uma subida futura). */
export async function acknowledgeRankUp(userId: string, upTo: unknown) {
  const requested = typeof upTo === 'number' && Number.isFinite(upTo) ? Math.max(0, Math.floor(upTo)) : 0;
  const [current, seen] = await Promise.all([currentIndex(userId), readSeen(userId)]);
  const target = Math.min(requested, current);
  if (seen === null || target > seen) await writeSeen(userId, target);
}
