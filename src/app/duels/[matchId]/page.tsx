import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { DuelArena } from '@/components/duels/DuelArena';

export default async function DuelPage({ params }: { params: Promise<{ matchId: string }> }) {
  if (!(await getCurrentUser())) redirect('/login');
  const { matchId } = await params;
  return <DuelArena key={matchId} eligible matchId={matchId} />;
}
