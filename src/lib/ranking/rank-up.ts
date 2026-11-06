import { supabase } from '@/lib/db/client';
import { classify } from './config';
import { getGlobalRanking } from './service';

/** Mudança de elo ainda não mostrada: `to > from` é subida, `to < from` é descida (índices em RANKS). */
export interface PendingRankChange { from: number; to: number }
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
 * Mudança de elo ainda não mostrada: compara o elo atual com o último que a pessoa viu (`profile_rank_seen`). Subir mostra a tela de
 * subida; descer (por exemplo, RP suspenso numa revisão) mostra a de descida; recuperar o elo perdido volta a comemorar.
 * Na primeira consulta de uma conta, apenas registra o ponto de partida.
 */
export async function pendingRankChange(userId: string): Promise<PendingRankChange | null> {
  const [current, seen] = await Promise.all([currentIndex(userId), readSeen(userId)]);
  if (seen === null) { await writeSeen(userId, current); return null; }
  return current === seen ? null : { from: seen, to: current };
}

/**
 * Marca a mudança como vista. O valor enviado só pode andar do último elo visto na direção do elo atual (nunca além dele),
 * para um pedido forjado não "queimar" uma mudança futura.
 */
export async function acknowledgeRankChange(userId: string, upTo: unknown) {
  const requested = typeof upTo === 'number' && Number.isFinite(upTo) ? Math.floor(upTo) : null;
  const [current, seen] = await Promise.all([currentIndex(userId), readSeen(userId)]);
  if (requested === null) return;
  if (seen === null) { await writeSeen(userId, current); return; }
  const low = Math.min(seen, current), high = Math.max(seen, current);
  const target = Math.min(high, Math.max(low, requested));
  if (target !== seen) await writeSeen(userId, target);
}
