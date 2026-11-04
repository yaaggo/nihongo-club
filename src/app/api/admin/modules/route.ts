import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { createModule } from '@/lib/content/repository';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.title || !body.slug || !body.stage_id) {
      return NextResponse.json({ error: 'Título, slug e etapa são obrigatórios' }, { status: 400 });
    }

    const newModule = await createModule({
      stage_id: body.stage_id,
      slug: body.slug,
      title: body.title,
      description: body.description || '',
      order_index: Number(body.order_index) || 1,
      is_available: body.is_available !== undefined ? Boolean(body.is_available) : true,
    });

    return NextResponse.json({ success: true, data: newModule });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao criar módulo';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
