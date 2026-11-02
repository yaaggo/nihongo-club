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
      const status = result.reason === 'locked' ? 409 : 400;
      const error = result.reason === 'locked' ? 'Etapa ainda bloqueada.' : 'Esta etapa é concluída pelo exercício.';
      return NextResponse.json({ error }, { status });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Complete step error:', error);
    return NextResponse.json({ error: 'Erro ao registrar a etapa.' }, { status: 500 });
  }
}
