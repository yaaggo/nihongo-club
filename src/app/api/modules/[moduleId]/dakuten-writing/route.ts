import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getWritingDrawings, WRITING_PHASES } from '@/lib/db';
import { isStepUnlocked, completeStep } from '@/lib/journey/service';
import { DAKUTEN_MODULE_ID, dakutenGroup } from '@/lib/journey/dakuten';
import { buildCompletion, captureCompletion } from '@/lib/journey/completion-service';

export async function POST(request: Request, { params }: { params: Promise<{ moduleId: string }> }) {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({error:'Origem inválida.'},{status:403});
  if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({error:'Formato inválido.'},{status:415});
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({error:'Não autorizado.'},{status:401});
  const { moduleId } = await params;
  if (moduleId !== DAKUTEN_MODULE_ID) return NextResponse.json({error:'Módulo não encontrado.'},{status:404});
  const body = await request.json().catch(() => null);
  const group = typeof body?.group === 'string' ? dakutenGroup(body.group) : undefined;
  if (!group) return NextResponse.json({error:'Subtópico inválido.'},{status:400});
  if (!(await isStepUnlocked(user.id,moduleId,'writing'))) return NextResponse.json({error:'Caligrafia bloqueada.'},{status:403});
  const [{ CHARACTERS }, drawings] = await Promise.all([getContent(),getWritingDrawings(user.id,moduleId)]);
  const characters = CHARACTERS.filter(c => c.module_id === moduleId);
  const groupCharacters = characters.filter(c => group.kana.split(' ').includes(c.japanese_character));
  const done = (c: typeof characters[number]) => WRITING_PHASES.every(phase => drawings.some(d => d.character_id === c.id && d.phase === phase && d.stroke_count >= (c.stroke_count ?? 1)));
  if (groupCharacters.length !== 5 || !groupCharacters.every(done)) return NextResponse.json({error:'Complete os desenhos desta família.'},{status:409});
  const allDone = characters.length === 25 && characters.every(done);
  if (!allDone) return NextResponse.json({success:true,allDone:false});
  const before = await captureCompletion(user.id,moduleId);
  const result = await completeStep(user.id,moduleId,'writing');
  if (!result.ok) return NextResponse.json({error:'Não foi possível concluir a caligrafia.'},{status:409});
  return NextResponse.json({success:true,allDone:true,completion:await buildCompletion(user.id,moduleId,'writing',before)});
}
