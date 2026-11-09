import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * "Cutucão" em tempo real entre as duas telas de um duelo. Não leva dado nenhum do jogo (o estado continua só no
 * servidor): avisa apenas "mudou algo, consulte agora". Assim o clique/resposta do adversário aparece na hora, em vez
 * de esperar a próxima consulta periódica (400–900 ms). Usa o Supabase Realtime Broadcast com a chave pública (a mesma
 * dos quadros); sem ela, um BroadcastChannel entre abas do mesmo navegador (desenvolvimento local).
 */
export interface DuelSignal { send(): void; close(): void }

let client: SupabaseClient | null = null;
function realtimeClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 20 } } });
  return client;
}

export function openDuelSignal(matchId: string, onSignal: () => void): DuelSignal {
  const supabase = realtimeClient();
  if (supabase) {
    const channel = supabase.channel(`duel-signal:${matchId}`, { config: { broadcast: { self: false, ack: false } } });
    let ready = false;
    channel.on('broadcast', { event: 'nudge' }, () => onSignal()).subscribe((status) => { ready = status === 'SUBSCRIBED'; });
    return {
      send() { if (ready) void channel.send({ type: 'broadcast', event: 'nudge', payload: {} }); },
      close() { void supabase.removeChannel(channel); },
    };
  }
  if (typeof BroadcastChannel === 'undefined') return { send() { /* sem canal: fica só a consulta periódica */ }, close() {} };
  const channel = new BroadcastChannel(`nihongo-duel-${matchId}`);
  let closed = false;
  channel.onmessage = () => onSignal();
  return {
    send() { if (!closed) channel.postMessage(1); },
    close() { closed = true; channel.close(); },
  };
}
