import { isStepUnlocked } from '@/lib/journey/service';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { deleteWritingDrawings, saveWritingDrawing, WRITING_PHASES, WritingPhase } from '@/lib/db';
import { buildSvg, extractPaths } from '@/lib/writing/svg';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ moduleId: string; characterId: string }> }
) {
  try {
    const user = await getCurrentUser();
  const { CHARACTERS, MODULES } = await getContent();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { moduleId, characterId } = await params;
    if (!(await isStepUnlocked(user.id, moduleId, 'writing'))) return NextResponse.json({ error: 'Etapa ainda bloqueada.' }, { status: 409 });
    const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
    const character = CHARACTERS.find((c) => c.id === characterId && c.module_id === moduleId);
    if (!moduleItem || !character) {
      return NextResponse.json({ error: 'Módulo ou caractere não encontrados.' }, { status: 404 });
    }


    const body = (await request.json().catch(() => null)) as { svg?: unknown; phase?: unknown } | null;
    const phase = WRITING_PHASES.find((p) => p === body?.phase) as WritingPhase | undefined;
    if (!phase) {
      return NextResponse.json({ error: 'Fase inválida.' }, { status: 400 });
    }
    const paths = typeof body?.svg === 'string' ? extractPaths(body.svg) : null;
    if (!paths) {
      return NextResponse.json({ error: 'Desenho inválido ou grande demais (máximo de 40 traços). Apague alguns traços e tente de novo.' }, { status: 400 });
    }

    await saveWritingDrawing(user.id, moduleItem.id, {
      character_id: character.id,
      phase,
      svg: buildSvg(paths),
      stroke_count: paths.length,
    });

    return NextResponse.json({ success: true, stroke_count: paths.length });
  } catch (error) {
    console.error('Save drawing error:', error);
    return NextResponse.json({ error: 'Erro ao salvar o desenho.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ moduleId: string; characterId: string }> }
) {
  try {
    const user = await getCurrentUser();
  const { CHARACTERS, MODULES } = await getContent();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { moduleId, characterId } = await params;
    if (!(await isStepUnlocked(user.id, moduleId, 'writing'))) return NextResponse.json({ error: 'Etapa ainda bloqueada.' }, { status: 409 });
    const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
    const character = CHARACTERS.find((c) => c.id === characterId && c.module_id === moduleId);
    if (!moduleItem || !character) {
      return NextResponse.json({ error: 'Módulo ou caractere não encontrados.' }, { status: 404 });
    }

    await deleteWritingDrawings(user.id, moduleItem.id, character.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete drawings error:', error);
    return NextResponse.json({ error: 'Erro ao apagar os desenhos.' }, { status: 500 });
  }
}
