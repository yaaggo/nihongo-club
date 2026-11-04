import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import {
  getPersistedJourneyConfig,
  savePersistedJourneyConfig,
  JourneyStep,
} from '@/lib/journey/config';
import { getContent } from '@/lib/content/repository';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) return NextResponse.json({ error: 'Acesso restrito.' }, { status: 403 });
  const { MODULES } = await getContent();
  const { moduleId } = await params;
  const config = await getPersistedJourneyConfig(moduleId);
  const moduleItem = MODULES.find((m) => m.id === moduleId);

  return NextResponse.json({
    success: true,
    steps: config.steps,
    bonusCoords: config.bonusCoords,
    moduleUpdates: config.moduleUpdates,
    module: moduleItem,
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const user = await getCurrentUser();
  const { MODULES } = await getContent();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const { moduleId } = await params;
    const body = await req.json();

    const config = await savePersistedJourneyConfig(moduleId, {
      steps: Array.isArray(body.steps) ? (body.steps as JourneyStep[]) : [],
      bonusCoords: Array.isArray(body.bonusCoords) ? (body.bonusCoords as [number, number]) : [1318, 205],
      moduleUpdates: body.moduleUpdates || {},
    });

    const updatedModule = MODULES.find((m) => m.id === moduleId);
    return NextResponse.json({
      success: true,
      steps: config.steps,
      bonusCoords: config.bonusCoords,
      moduleUpdates: config.moduleUpdates,
      module: updatedModule,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao salvar alterações da trilha';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
