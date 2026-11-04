import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getEloState } from '@/lib/reviews/service';
import { EloOverview } from '@/components/elo/EloOverview';

export default async function EloPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const [state, content] = await Promise.all([getEloState(user.id), getContent()]);
  return <EloOverview user={user} state={state} content={content}/>;
}
