import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { BoardContentError, loadBoardContent, MAX_SAVED_BYTES, saveBoardContent } from '@/lib/boards/service';

const noStore = { 'Cache-Control': 'no-store' };
const ERRORS = {
  missing: ['Este quadro não existe ou não é um quadro salvo.', 404],
  forbidden: ['Você não pode salvar este quadro agora.', 403],
  invalid: ['Conteúdo do quadro inválido.', 400],
  'too-large': ['O quadro ficou grande demais para salvar (máximo de 4 MB comprimido). Tire algumas imagens.', 413],
} as const;
const fail = (error: unknown, fallback: string) => error instanceof BoardContentError
  ? NextResponse.json({ error: ERRORS[error.reason][0], reason: error.reason }, { status: ERRORS[error.reason][1] })
  : NextResponse.json({ error: fallback }, { status: 503 });

/** Conteúdo salvo de um quadro salvo (lista de itens em JSON). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  try { return new NextResponse(await loadBoardContent(id, user.id), { headers: { ...noStore, 'Content-Type': 'application/json; charset=utf-8' } }); }
  catch (error) { return fail(error, 'Não foi possível abrir o quadro salvo.'); }
}

/** Salva o quadro. Corpo: a lista de itens em JSON, comprimida pelo navegador (`application/gzip`) ou não (`application/json`). */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  if (Number(request.headers.get('content-length') ?? 0) > MAX_SAVED_BYTES) return fail(new BoardContentError('too-large'), '');
  try {
    const body = Buffer.from(await request.arrayBuffer());
    const gzipped = (request.headers.get('content-type') ?? '').startsWith('application/gzip');
    return NextResponse.json(await saveBoardContent(id, user.id, body, gzipped), { headers: noStore });
  } catch (error) { return fail(error, 'Não foi possível salvar o quadro.'); }
}
