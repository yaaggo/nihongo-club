import { NextResponse } from 'next/server';
import { getStageChallengeLeaderboard } from '@/lib/db';
import { getContent } from '@/lib/content/repository';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { STAGE_CHALLENGES } = await getContent();
    const { id: challengeId } = await params;
    const challenge = STAGE_CHALLENGES.find((c) => c.id === challengeId);
    if (!challenge) {
      return NextResponse.json({ error: 'Desafio não encontrado.' }, { status: 404 });
    }

    const leaderboard = await getStageChallengeLeaderboard(challengeId);

    return NextResponse.json({
      challenge: {
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        max_errors: challenge.max_errors,
      },
      leaderboard,
    });
  } catch (error: unknown) {
    console.error('Challenge leaderboard error:', error);
    return NextResponse.json({ error: 'Erro ao carregar leaderboard do desafio.' }, { status: 500 });
  }
}
