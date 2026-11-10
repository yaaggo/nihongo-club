import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BoardMessage } from './types';
import { authenticateBoardMessage } from './messages';
import type { BoardConnection } from './realtime-auth';

export type TransportKind = 'supabase' | 'local';
export interface BoardTransport {
  /** `supabase`: tempo real entre computadores. `local`: só entre abas do mesmo navegador (sem a chave pública configurada). */
  kind: TransportKind;
  send(message: BoardMessage): void;
  close(): void;
}

/** Mensagens maiores que isso (imagens, sincronização completa) viajam em pedaços, para caber no limite do tempo real. */
export const CHUNK_SIZE = 20_000;

/** Quebra uma mensagem grande em pedaços numerados; mensagens pequenas seguem inteiras. */
export function splitMessage(message: BoardMessage, id: string, size = CHUNK_SIZE): ({ kind: 'm'; message: BoardMessage } | { kind: 'c'; id: string; i: number; n: number; data: string })[] {
  const text = JSON.stringify(message);
  if (text.length <= size) return [{ kind: 'm', message }];
  const n = Math.ceil(text.length / size);
  return Array.from({ length: n }, (_, i) => ({ kind: 'c' as const, id, i, n, data: text.slice(i * size, (i + 1) * size) }));
}

/** Junta os pedaços de volta; devolve a mensagem quando o último pedaço chega. */
export function createAssembler() {
  const parts = new Map<string, { n: number; got: Map<number, string>; at: number;size:number }>();
  return (chunk: { id: string; i: number; n: number; data: string }): BoardMessage | null => {
    if(!chunk||typeof chunk.id!=='string'||chunk.id.length>100||!Number.isInteger(chunk.n)||chunk.n<1||chunk.n>800||!Number.isInteger(chunk.i)||chunk.i<0||chunk.i>=chunk.n||typeof chunk.data!=='string'||chunk.data.length>60_000)return null;
    const now = Date.now();
    for (const [key, value] of parts) if (now - value.at > 60_000) parts.delete(key);
    if(!parts.has(chunk.id)&&parts.size>=8)return null;
    const entry = parts.get(chunk.id) ?? { n: chunk.n, got: new Map<number, string>(), at: now,size:0 };
    if(entry.n!==chunk.n)return null;
    entry.size+=chunk.data.length-(entry.got.get(chunk.i)?.length??0);
    const total=[...parts.values()].reduce((sum,item)=>sum+item.size,0)+(parts.has(chunk.id)?0:entry.size);
    if(entry.size>16*1024*1024||total>24*1024*1024){parts.delete(chunk.id);return null;}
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
export function openTransport(boardId: string, onMessage: (message: BoardMessage) => void, onReady?: () => void,onError?:(message:string)=>void): BoardTransport {
  const assemble = createAssembler();
  const handle = (wire: Wire) => {
    if (wire.kind === 'm') onMessage(wire.message);
    else { const message = assemble(wire); if (message) onMessage(message); }
  };

  const supabase = realtimeClient();
  if (supabase) {
    let closed=false,refreshing=false,connection:BoardConnection|null=null,ownReady=false,tokenAt=0;
    let readyTimer:ReturnType<typeof setTimeout>|undefined;
    const channels=new Map<string,{channel:ReturnType<SupabaseClient['channel']>;assemble:ReturnType<typeof createAssembler>}>();
    const queue:Wire[]=[];
    const notify=()=>{clearTimeout(readyTimer);readyTimer=setTimeout(()=>{if(!closed)onReady?.();},50);};
    const push=(wire:Wire)=>{
      if(!connection||!ownReady){if(queue.length<400)queue.push(wire);else onError?.('Há muitas alterações sem conexão. Aguarde a sala reconectar.');return;}
      const channel=channels.get(connection.userId)?.channel;
      if(channel)void channel.send({type:'broadcast',event:'w',payload:wire}).then(status=>{if(status!=='ok')onError?.('A conexão do quadro oscilou. Confira se suas alterações foram salvas.');});
    };
    async function refresh(){
      if(closed||refreshing)return;refreshing=true;
      try{
        const response=await fetch(`/api/boards/${boardId}/connection`,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok){if(response.status===401||response.status===403){ownReady=false;for(const {channel}of channels.values())void supabase!.removeChannel(channel);channels.clear();}throw new Error('Não foi possível conectar com segurança ao quadro. Tente abrir a sala novamente.');}
        const next=await response.json() as BoardConnection;if(closed)return;
        const changed=connection?.epoch!==next.epoch;
        if(changed){ownReady=false;for(const {channel}of channels.values())await supabase!.removeChannel(channel);channels.clear();}
        connection=next;
        if(changed||Date.now()-tokenAt>30_000){await supabase!.realtime.setAuth(next.token);tokenAt=Date.now();}
        const wanted=new Set(next.members.map(member=>member.id));
        for(const [id,{channel}]of channels)if(!wanted.has(id)){await supabase!.removeChannel(channel);channels.delete(id);onMessage({t:'bye',id});}
        for(const peer of next.members){
          if(channels.has(peer.id))continue;
          const assemble=createAssembler();
          const channel=supabase!.channel(`board:${boardId}:${next.epoch}:${peer.id}`,{config:{private:true,broadcast:{self:false,ack:true}}});
          channels.set(peer.id,{channel,assemble});
          channel.on('broadcast',{event:'w'},({payload})=>{
            if(closed||!connection||connection.epoch!==next.epoch)return;
            const sender=connection.members.find(member=>member.id===peer.id);if(!sender)return;
            const wire=payload as Wire;if(!wire||typeof wire!=='object')return;
            const raw=wire.kind==='m'?wire.message:wire.kind==='c'?assemble(wire):null;
            const message=authenticateBoardMessage(raw,sender,connection.ownerId);if(!message)return;
            if(connection.muted.includes(peer.id)&&['add','upd','del','live','sync'].includes(message.t))return;
            onMessage(message);
            if(message.t==='mod')void refresh();
          }).subscribe(status=>{
            if(closed)return;
            if(peer.id===connection?.userId){ownReady=status==='SUBSCRIBED';if(ownReady)queue.splice(0).forEach(push);}
            if(status==='SUBSCRIBED')notify();
            else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')onError?.('Não foi possível conectar ao tempo real do quadro.');
          });
        }
      }catch(error){if(!closed)onError?.(error instanceof Error?error.message:'Falha de conexão do quadro.');}
      finally{refreshing=false;}
    }
    void refresh();const timer=setInterval(()=>void refresh(),5000);
    return{kind:'supabase',send(message){if(!closed)for(const wire of splitMessage(message,uid()))push(wire);},close(){closed=true;clearInterval(timer);clearTimeout(readyTimer);queue.length=0;for(const {channel}of channels.values())void supabase.removeChannel(channel);channels.clear();}};
  }

  if(process.env.NODE_ENV==='production'){
    queueMicrotask(()=>onError?.('O tempo real está indisponível. Tente abrir a sala novamente.'));
    return{kind:'supabase',send(){},close(){}};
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
