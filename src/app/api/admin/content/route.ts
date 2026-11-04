import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';

export async function GET() {
  const user = await getCurrentUser();
  const { STAGES, MODULES, CHARACTERS, WORDS, EXERCISES, STAGE_CHALLENGES } = await getContent();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  return NextResponse.json({
    success: true,
    data: {
      stages: STAGES,
      modules: MODULES,
      characters: CHARACTERS,
      words: WORDS,
      exercises: EXERCISES,
      challenges: STAGE_CHALLENGES,
    },
  });
}
