import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isAdministrator } from '@/lib/auth/admin';
import { getStoredSteps, storeStep } from '@/lib/db';
import { completeStep, isStepUnlocked } from '@/lib/journey/service';
import { DAKUTEN_GROUPS, DAKUTEN_MODULE_ID, dakutenGroup, dakutenGroupAvailable } from '@/lib/journey/dakuten';
import { captureCompletion, buildCompletion } from '@/lib/journey/completion-service';

export async function POST(request: Request, { params }: { params: Promise<{ moduleId: string }> }) {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'Formato inválido.' }, { status: 415 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { moduleId } = await params;
  if (moduleId !== DAKUTEN_MODULE_ID) return NextResponse.json({ error: 'Módulo não encontrado.' }, { status: 404 });
  const body = await request.json().catch(() => null);
  const group = typeof body?.group === 'string' ? dakutenGroup(body.group) : undefined;
  if (!group) return NextResponse.json({ error: 'Subtópico inválido.' }, { status: 400 });
  const expected = group.kana.split(' ');
  if (!Array.isArray(body?.answers) || body.answers.length !== expected.length || expected.some((answer, index) => body.answers[index] !== answer)) {
    return NextResponse.json({ error: 'Conclua a prática desta família antes de avançar.' }, { status: 400 });
  }
  if (!(await isStepUnlocked(user.id, moduleId, 'learn'))) return NextResponse.json({ error: 'Introdução bloqueada.' }, { status: 403 });
  const stored = await getStoredSteps(user.id, moduleId);
  if (!dakutenGroupAvailable(group.id, stored, isAdministrator(user))) return NextResponse.json({ error: 'Conclua os subtópicos anteriores.' }, { status: 409 });
  const before = await captureCompletion(user.id, moduleId);
  await storeStep(user.id, moduleId, group.key);
  const updated = await getStoredSteps(user.id, moduleId);
  const allDone = DAKUTEN_GROUPS.every(item => updated.includes(item.key));
  if (allDone && !updated.includes('learn')) {
    const result = await completeStep(user.id, moduleId, 'learn');
    if (!result.ok) return NextResponse.json({ error: 'Não foi possível concluir a introdução.' }, { status: 409 });
  }
  return NextResponse.json({ success: true, allDone, completion: allDone ? await buildCompletion(user.id, moduleId, 'learn', before) : null });
}
