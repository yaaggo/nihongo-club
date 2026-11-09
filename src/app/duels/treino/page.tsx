import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { canDuel } from '@/lib/duels/service';
import { KanaClimbPractice } from '@/components/duels/typing/KanaClimbPractice';

export const metadata: Metadata = { title: 'Treino KanaClimb | NihongoClimb' };
export const dynamic = 'force-dynamic';

/** Treino dos modos que dão para treinar sozinho (por enquanto, o KanaClimb). */
export default async function DuelPracticePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (!(await canDuel(user))) redirect('/duels');
  return <KanaClimbPractice me={{ name: user.display_name || user.username, avatar: user.avatar_url }} />;
}
