import {observeRoute} from '@/lib/observability';
import { getCurrentUser } from '@/lib/auth/get-user';
import { duelRequest } from '@/lib/duels/service';
import { DuelError } from '@/lib/duels/engine';
import type { DuelCommand } from '@/lib/duels/types';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };
async function handlePOST(request: Request) {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return Response.json({ error: 'Origem inválida.' }, { status: 403, headers });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return Response.json({ error: 'Formato inválido.' }, { status: 415, headers });
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401, headers });
  try {
    // Bound the streamed body, including requests without Content-Length.
    const reader = request.body?.getReader();
    if (!reader) throw new DuelError('Requisição vazia.', 400);
    let size = 0, raw = '';
    const decoder = new TextDecoder();
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 12_000) { await reader.cancel(); throw new DuelError('Requisição muito grande.', 413); } raw += decoder.decode(value, { stream: true }); }
    raw += decoder.decode();
    let cmd: DuelCommand;
    try { cmd = JSON.parse(raw); } catch { throw new DuelError('Dados inválidos.', 400); }
    if (!cmd || !['sync', 'join', 'cancel', 'ready', 'leave', 'answer', 'type', 'grab', 'janken'].includes(cmd.action) || typeof cmd.tab !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(cmd.tab)) throw new DuelError('Comando inválido.', 400);
    if (cmd.matchId !== undefined && (typeof cmd.matchId !== 'string' || !/^[a-f0-9-]{36}$/i.test(cmd.matchId))) throw new DuelError('Duelo inválido.', 400);
    if (['ready', 'leave', 'answer', 'type', 'grab', 'janken'].includes(cmd.action) && !cmd.matchId) throw new DuelError('Informe o duelo.', 400);
    if ('mode' in cmd && cmd.mode !== undefined && cmd.mode !== 'quiz' && cmd.mode !== 'typing' && cmd.mode !== 'karuta' && cmd.mode !== 'tug') throw new DuelError('Modo inválido.', 400);
    if ('progress' in cmd && cmd.progress !== undefined && (!cmd.progress || typeof cmd.progress !== 'object' || ![cmd.progress.stage, cmd.progress.word, cmd.progress.chars].every((n) => Number.isInteger(n) && n >= 0 && n <= 100))) throw new DuelError('Progresso inválido.', 400);
    if (cmd.action === 'janken' && (!Number.isInteger(cmd.round) || cmd.round < 1 || cmd.round > 200 || !['rock', 'paper', 'scissors'].includes(cmd.pick))) throw new DuelError('Escolha inválida.', 400);
    if (cmd.action === 'grab' && (!Number.isInteger(cmd.turn) || cmd.turn < 1 || cmd.turn > 100 || typeof cmd.cardId !== 'string' || !/^[a-f0-9-]{8}$/.test(cmd.cardId) || typeof cmd.requestId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(cmd.requestId))) throw new DuelError('Clique inválido.', 400);
    if (cmd.action === 'type' && (!Number.isInteger(cmd.stage) || cmd.stage < 1 || !Number.isInteger(cmd.index) || cmd.index < 0 || cmd.index > 50 || typeof cmd.requestId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(cmd.requestId) || typeof cmd.value !== 'string' || cmd.value.length > 80)) throw new DuelError('Palavra inválida.', 400);
    if (cmd.action === 'answer' && (!Number.isInteger(cmd.round) || cmd.round < 1 || typeof cmd.questionId !== 'string' || cmd.questionId.length > 80 || typeof cmd.requestId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(cmd.requestId) || typeof cmd.value !== 'string' || cmd.value.length > 4096)) throw new DuelError('Resposta inválida.', 400);
    return Response.json(await duelRequest(user, cmd), { headers });
  } catch (error) {
    if (error instanceof DuelError) return Response.json({ error: error.message }, { status: error.status, headers });
    console.error('Falha em duelos:', error instanceof Error ? error.message : 'Erro desconhecido');
    return Response.json({ error: 'Não foi possível atualizar o duelo.' }, { status: 500, headers });
  }
}

export const POST=observeRoute('duel.command',handlePOST);
