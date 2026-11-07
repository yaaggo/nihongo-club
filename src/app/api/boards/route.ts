import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { cleanName, createBoard, listBoards } from '@/lib/boards/service';

const noStore = { 'Cache-Control': 'no-store' };

/** Quadros ativos agora (com gente ou recém-criados). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  try { return NextResponse.json({ boards: await listBoards() }, { headers: noStore }); }
  catch { return NextResponse.json({ error: 'Não foi possível listar os quadros.' }, { status: 503 }); }
}

/** Cria um quadro: `{ name }`. Quem cria é o dono (administra a sala). */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  const name = cleanName(body?.name);
  if (!name) return NextResponse.json({ error: 'Dê um nome de até 40 caracteres ao quadro.' }, { status: 400 });
  try {
    const id = await createBoard({ id: user.id, name: user.display_name || user.username, avatar: user.avatar_url }, name);
    return NextResponse.json({ id }, { status: 201, headers: noStore });
  } catch { return NextResponse.json({ error: 'Não foi possível criar o quadro.' }, { status: 503 }); }
}
