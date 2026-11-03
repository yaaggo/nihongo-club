import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { saveJourneySteps, getJourneySteps, getBonusCoords, saveBonusCoords, JourneyStep } from '@/lib/journey/steps';
import { updateModule, MODULES } from '@/lib/content/data';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const { moduleId } = await params;
  const steps = getJourneySteps(moduleId);
  const bonusCoords = getBonusCoords(moduleId);
  const moduleItem = MODULES.find((m) => m.id === moduleId);

  return NextResponse.json({
    success: true,
    steps,
    bonusCoords,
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

    let updatedSteps = getJourneySteps(moduleId);
    if (Array.isArray(body.steps)) {
      updatedSteps = saveJourneySteps(moduleId, body.steps as JourneyStep[]);
    }

    let updatedBonusCoords = getBonusCoords(moduleId);
    if (Array.isArray(body.bonusCoords) && body.bonusCoords.length === 2) {
      updatedBonusCoords = saveBonusCoords(moduleId, body.bonusCoords as [number, number]);
    }

    let updatedModule = MODULES.find((m) => m.id === moduleId);
    if (body.moduleUpdates && updatedModule) {
      updatedModule = updateModule(moduleId, body.moduleUpdates) || updatedModule;
    }

    return NextResponse.json({
      success: true,
      steps: updatedSteps,
      bonusCoords: updatedBonusCoords,
      module: updatedModule,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao salvar alterações da trilha';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
