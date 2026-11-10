import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { deleteBoard } from '@/lib/boards/service';
import {assertSameOrigin,requestErrorResponse} from '@/lib/http/request';

/** O dono encerra o quadro. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    const { id } = await params;
    if (!(await deleteBoard(id, user.id))) return NextResponse.json({ error: 'Só o dono pode encerrar o quadro.' }, { status: 403 });
    return NextResponse.json({ success: true });
  }catch(error){return requestErrorResponse(error,'Não foi possível encerrar o quadro.');}
}
