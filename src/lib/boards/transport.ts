import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BoardMessage } from './types';

export type TransportKind = 'supabase' | 'local';
export interface BoardTransport {
  /** `supabase`: tempo real entre computadores. `local`: só entre abas do mesmo navegador (sem a chave pública configurada). */
  kind: TransportKind;
  send(message: BoardMessage): void;
  close(): void;
}

/** Mensagens maiores que isso (imagens, sincronização completa) viajam em pedaços, para caber no limite do tempo real. */
export const CHUNK_SIZE = 60_000;

/** Quebra uma mensagem grande em pedaços numerados; mensagens pequenas seguem inteiras. */
export function splitMessage(message: BoardMessage, id: string, size = CHUNK_SIZE): ({ kind: 'm'; message: BoardMessage } | { kind: 'c'; id: string; i: number; n: number; data: string })[] {
  const text = JSON.stringify(message);
  if (text.length <= size) return [{ kind: 'm', message }];
  const n = Math.ceil(text.length / size);
  return Array.from({ length: n }, (_, i) => ({ kind: 'c' as const, id, i, n, data: text.slice(i * size, (i + 1) * size) }));
}

/** Junta os pedaços de volta; devolve a mensagem quando o último pedaço chega. */
export function createAssembler() {
  const parts = new Map<string, { n: number; got: Map<number, string>; at: number }>();
  return (chunk: { id: string; i: number; n: number; data: string }): BoardMessage | null => {
    const now = Date.now();
    for (const [key, value] of parts) if (now - value.at > 60_000) parts.delete(key);
    const entry = parts.get(chunk.id) ?? { n: chunk.n, got: new Map<number, string>(), at: now };
    entry.got.set(chunk.i, chunk.data);
    parts.set(chunk.id, entry);
    if (entry.got.size < entry.n) return null;
    parts.delete(chunk.id);
    let text = '';
    for (let i = 0; i < entry.n; i++) text += entry.got.get(i) ?? '';
    try { return JSON.parse(text) as BoardMessage; } catch { return null; }
  };
}

type Wire = ReturnType<typeof splitMessage>[number];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

let client: SupabaseClient | null = null;
function realtimeClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 40 } } });
  return client;
}

/** Abre a sala. Sem a chave pública do Supabase, funciona só entre abas do mesmo navegador (útil para testar). */
export function openTransport(boardId: string, onMessage: (message: BoardMessage) => void, onReady?: () => void): BoardTransport {
  const assemble = createAssembler();
  const handle = (wire: Wire) => {
    if (wire.kind === 'm') onMessage(wire.message);
    else { const message = assemble(wire); if (message) onMessage(message); }
  };

  const supabase = realtimeClient();
  if (supabase) {
    const channel = supabase.channel(`board:${boardId}`, { config: { broadcast: { self: false, ack: false } } });
    let ready = false;
    const queue: Wire[] = [];
    const push = (wire: Wire) => { void channel.send({ type: 'broadcast', event: 'w', payload: wire }); };
    channel.on('broadcast', { event: 'w' }, ({ payload }) => handle(payload as Wire)).subscribe((status) => {
      if (status === 'SUBSCRIBED') { ready = true; queue.splice(0).forEach(push); onReady?.(); }
    });
    return {
      kind: 'supabase',
      send(message) { for (const wire of splitMessage(message, uid())) { if (ready) push(wire); else queue.push(wire); } },
      close() { void supabase.removeChannel(channel); },
    };
  }

  const channel = new BroadcastChannel(`nihongo-board-${boardId}`);
  let closed = false;   // o React monta, desmonta e monta de novo em desenvolvimento: não mexe num canal já fechado
  channel.onmessage = (event) => handle(event.data as Wire);
  queueMicrotask(() => { if (!closed) onReady?.(); });
  return {
    kind: 'local',
    send(message) { if (closed) return; for (const wire of splitMessage(message, uid())) channel.postMessage(wire); },
    close() { closed = true; channel.close(); },
  };
}
