import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getEloState } from '@/lib/reviews/service';
import { EloOverview } from '@/components/elo/EloOverview';
import { duelWins } from '@/lib/duels/service';

export default async function EloPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const [state, content, wins] = await Promise.all([getEloState(user.id), getContent(), duelWins(user.id)]);
  return <EloOverview user={user} state={state} content={content} wins={wins}/>;
}
