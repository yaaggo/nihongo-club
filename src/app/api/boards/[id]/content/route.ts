import {observeRoute} from '@/lib/observability';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { BoardContentError, loadBoardSnapshot, MAX_SAVED_BYTES, saveBoardContent } from '@/lib/boards/service';
import {assertSameOrigin,readBody,RequestError,requestErrorResponse} from '@/lib/http/request';

const noStore = { 'Cache-Control': 'no-store' };
const ERRORS = {
  missing: ['Este quadro não existe ou não é um quadro salvo.', 404],
  forbidden: ['Você não pode salvar este quadro agora.', 403],
  invalid: ['Conteúdo do quadro inválido.', 400],
  'too-large': ['O quadro ficou grande demais para salvar (máximo de 4 MB comprimido). Tire algumas imagens.', 413],
  conflict: ['Outra aba salvou uma versão mais recente. Exporte uma cópia do seu desenho antes de reabrir o quadro.',409],
} as const;
const fail = (error: unknown, fallback: string) => error instanceof RequestError?requestErrorResponse(error,fallback):error instanceof BoardContentError
  ? NextResponse.json({ error: ERRORS[error.reason][0], reason: error.reason }, { status: ERRORS[error.reason][1] })
  : NextResponse.json({ error: fallback }, { status: 503 });

/** Conteúdo salvo de um quadro salvo (lista de itens em JSON). */
async function handleGET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  try { const snapshot=await loadBoardSnapshot(id,user.id);return new NextResponse(snapshot.json,{headers:{...noStore,'Content-Type':'application/json; charset=utf-8','X-Board-Version':String(snapshot.version),ETag:`"${snapshot.version}"`}}); }
  catch (error) { return fail(error, 'Não foi possível abrir o quadro salvo.'); }
}

/** Salva o quadro. Corpo: a lista de itens em JSON, comprimida pelo navegador (`application/gzip`) ou não (`application/json`). */
async function handlePUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  if (Number(request.headers.get('content-length') ?? 0) > MAX_SAVED_BYTES) return fail(new BoardContentError('too-large'), '');
  try {
    assertSameOrigin(request);
    const expected=request.headers.get('if-match'),revisionId=request.headers.get('idempotency-key');
    if(expected===null)throw new RequestError('Reabra o quadro antes de salvar.',428);
    const version=Number(expected.replace(/"/g,''));
    if(!Number.isSafeInteger(version)||version<0||!revisionId||!/^[a-f0-9-]{36}$/i.test(revisionId))throw new RequestError('Versão do salvamento inválida.');
    if(!['application/json','application/gzip'].includes(request.headers.get('content-type')?.split(';')[0]??''))throw new RequestError('Formato inválido.',415);
    const body = Buffer.from(await readBody(request,MAX_SAVED_BYTES));
    const gzipped = (request.headers.get('content-type') ?? '').startsWith('application/gzip');
    return NextResponse.json(await saveBoardContent(id, user.id, body, gzipped,{expectedVersion:version,revisionId}), { headers: noStore });
  } catch (error) { return fail(error, 'Não foi possível salvar o quadro.'); }
}

export const GET=observeRoute('board.load',handleGET);

export const PUT=observeRoute('board.save',handlePUT);
