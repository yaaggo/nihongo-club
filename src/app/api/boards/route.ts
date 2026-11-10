import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { BoardLimitError, cleanName, createBoard, listBoards, listSavedBoards } from '@/lib/boards/service';
import {readJson,requestErrorResponse} from '@/lib/http/request';

const noStore = { 'Cache-Control': 'no-store' };

/** Quadros públicos ativos agora (com gente ou recém-criados) e os quadros salvos de quem pede. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try {
    const [boards, mine] = await Promise.all([listBoards(), listSavedBoards(user.id)]);
    return NextResponse.json({ boards, mine }, { headers: noStore });
  } catch { return NextResponse.json({ error: 'Não foi possível listar os quadros.' }, { status: 503 }); }
}

/** Cria um quadro: `{ name, kind?: 'public' | 'saved' }`. Quem cria é o dono (administra a sala). Salvos: até 4 por pessoa. */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    const body = await readJson(request,2048);
    const name = cleanName(body?.name);
    if (!name) return NextResponse.json({ error: 'Dê um nome de até 40 caracteres ao quadro.' }, { status: 400 });
    const kind = body?.kind === 'saved' ? 'saved' : 'public';
    const id = await createBoard({ id: user.id, name: user.display_name || user.username, avatar: user.avatar_url }, name, kind);
    return NextResponse.json({ id }, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof BoardLimitError) return NextResponse.json({ error: error.message, reason: 'limit' }, { status: 409 });
    return requestErrorResponse(error,'Não foi possível criar o quadro.');
  }
}
