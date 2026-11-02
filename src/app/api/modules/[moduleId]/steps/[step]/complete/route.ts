import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { MODULES } from '@/lib/content/data';
import { completeStep } from '@/lib/journey/service';
import { JOURNEY_STEPS, StepKey } from '@/lib/journey/steps';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ moduleId: string; step: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { moduleId, step } = await params;
    const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
    const stepItem = JOURNEY_STEPS.find((s) => s.key === step);
    if (!moduleItem || !stepItem) {
      return NextResponse.json({ error: 'Módulo ou etapa não encontrados.' }, { status: 404 });
    }

    const result = await completeStep(user.id, moduleItem.id, stepItem.key as StepKey);
    if (!result.ok) {
      if (result.reason === 'locked') {
        return NextResponse.json({ error: 'Etapa ainda bloqueada.' }, { status: 409 });
      }
      if (result.reason === 'incomplete') {
        return NextResponse.json({ error: 'Faltam desenhos para concluir a escrita.' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Esta etapa é concluída pelo exercício.' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Complete step error:', error);
    return NextResponse.json({ error: 'Erro ao registrar a etapa.' }, { status: 500 });
  }
}
