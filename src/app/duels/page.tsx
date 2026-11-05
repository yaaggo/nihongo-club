import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { canDuel } from '@/lib/duels/service';
import { DuelArena } from '@/components/duels/DuelArena';

export default async function DuelsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return <DuelArena eligible={await canDuel(user)} />;
}
