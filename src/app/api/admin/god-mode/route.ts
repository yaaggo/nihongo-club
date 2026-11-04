import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import {
  storeStep,
  startExerciseAttempt,
  finishExerciseAttempt,
  localDb,
  supabase,
} from '@/lib/db';
import { getJourneySteps } from '@/lib/journey/steps';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const { EXERCISES, MODULES } = await getContent();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action, moduleId, stepKey, exerciseId } = body;

    if (!moduleId || !MODULES.some((m) => m.id === moduleId)) {
      return NextResponse.json({ error: 'moduleId é obrigatório' }, { status: 400 });
    }

    // 1. Desbloquear todas as etapas do módulo com 100% de aproveitamento
    if (action === 'unlock-all-module') {
      await storeStep(user.id, moduleId, 'learn');
      await storeStep(user.id, moduleId, 'writing');

      const moduleExercises = EXERCISES.filter((e) => e.module_id === moduleId);
      for (const ex of moduleExercises) {
        const attempt = await startExerciseAttempt(user.id, ex.id);
        await finishExerciseAttempt(attempt.id, user.id, ex.question_count, 0);
      }

      return NextResponse.json({ success: true, message: 'Todas as etapas foram concluídas com 100%!' });
    }

    // 2. Concluir etapa específica instantaneamente
    if (action === 'complete-single-step') {
      if (stepKey === 'learn' || stepKey === 'writing') {
        await storeStep(user.id, moduleId, stepKey);
      }

      const exId = exerciseId || getJourneySteps(moduleId).find((s) => s.key === stepKey)?.exerciseId;
      if (exId) {
        const ex = EXERCISES.find((e) => e.id === exId);
        if (!ex || ex.module_id !== moduleId) return NextResponse.json({ error: 'Exercício inválido.' }, { status: 400 });
        const qCount = ex.question_count;
        const attempt = await startExerciseAttempt(user.id, exId);
        await finishExerciseAttempt(attempt.id, user.id, qCount, 0);
      }

      return NextResponse.json({ success: true, message: `Etapa ${stepKey} concluída!` });
    }

    // 3. Resetar progresso deste módulo para testar como aluno novo
    if (action === 'reset-module-progress') {
      if (supabase) {
        const ids = EXERCISES.filter((e) => e.module_id === moduleId).map((e) => e.id);
        const results = await Promise.all([supabase.from('module_step_progress').delete().eq('user_id', user.id).eq('module_id', moduleId), supabase.from('exercise_attempts').delete().eq('user_id', user.id).in('exercise_id', ids)]);
        for (const result of results) if (result.error) throw new Error(result.error.message);
      } else {
        localDb.stepProgress.delete(`${user.id}|${moduleId}|learn`);
        localDb.stepProgress.delete(`${user.id}|${moduleId}|writing`);
        for (const [id, att] of localDb.exerciseAttempts.entries()) {
          if (att.user_id === user.id) {
            const ex = EXERCISES.find((e) => e.id === att.exercise_id);
            if (ex?.module_id === moduleId) {
              localDb.exerciseAttempts.delete(id);
            }
          }
        }
      }

      return NextResponse.json({ success: true, message: 'Progresso do módulo resetado com sucesso!' });
    }

    return NextResponse.json({ error: 'Ação desconhecida' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro no God Mode';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
