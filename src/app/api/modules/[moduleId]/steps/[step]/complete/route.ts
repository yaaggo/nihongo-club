import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { completeStep } from '@/lib/journey/service';
import { getPersistedJourneyConfig } from '@/lib/journey/config';
import { StepKey } from '@/lib/journey/steps';
import { validateWordsProof } from '@/lib/words/completion-proof';
import { captureCompletion, buildCompletion } from '@/lib/journey/completion-service';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ moduleId: string; step: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { MODULES } = await getContent();
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const { moduleId, step } = await params;
    const moduleItem = MODULES.find((m) => (m.id === moduleId || m.slug === moduleId) && m.is_available);
    if (!moduleItem) {
      return NextResponse.json({ error: 'Módulo não encontrado.' }, { status: 404 });
    }

    const { steps } = await getPersistedJourneyConfig(moduleItem.id);
    const stepItem = steps.find((s) => s.key === step) || (step === 'words_tutorial' ? { key: 'words_tutorial' } : null);
    if (!stepItem && step !== 'words' && step !== 'words_tutorial') {
      return NextResponse.json({ error: 'Etapa não encontrada.' }, { status: 404 });
    }

    const targetKey = (stepItem ? stepItem.key : step) as StepKey;
    if (targetKey === 'words') {
      const evidence = await request.json().catch(() => null);
      if (!validateWordsProof(user.id, moduleItem.id, evidence?.completionProof, evidence?.answers)) {
        return NextResponse.json({ error: 'Conclua todas as perguntas da prática de palavras. Reabra a atividade se a sessão expirou.' }, { status: 400 });
      }
    }
    const before = await captureCompletion(user.id, moduleItem.id);
    const result = await completeStep(user.id, moduleItem.id, targetKey);
    if (!result.ok) {
      if (result.reason === 'locked') {
        return NextResponse.json({ error: 'Etapa ainda bloqueada.' }, { status: 409 });
      }
      if (result.reason === 'incomplete') {
        return NextResponse.json({ error: targetKey === 'learn' ? 'Conclua os cinco subtópicos da introdução.' : 'Faltam desenhos para concluir a escrita.' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Esta etapa é concluída pelo exercício.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, completion: await buildCompletion(user.id, moduleItem.id, targetKey, before) });
  } catch (error) {
    console.error('Complete step error:', error);
    return NextResponse.json({ error: 'Erro ao registrar a etapa.' }, { status: 500 });
  }
}
