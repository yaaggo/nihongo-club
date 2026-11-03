import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, CHARACTERS, WORDS, EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.username !== 'admin') {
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
