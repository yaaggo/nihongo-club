import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import {
  getPersistedJourneyConfig,
  savePersistedJourneyConfig,
  JourneyStep,
} from '@/lib/journey/steps';
import { updateModule, MODULES } from '@/lib/content/data';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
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
  if (!user || user.username.toLowerCase() !== 'admin') {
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

    let updatedModule = MODULES.find((m) => m.id === moduleId);
    if (body.moduleUpdates && updatedModule) {
      updatedModule = updateModule(moduleId, body.moduleUpdates) || updatedModule;
    }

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
