import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isTeacher } from '@/lib/auth/roles';
import { activeDuel, canDuel, duelLosses, duelWins } from '@/lib/duels/service';
import { Navbar } from '@/components/ui/Navbar';
import { DuelHub } from '@/components/duels/DuelHub';

export const metadata: Metadata = { title: 'Duelos | NihongoClimb' };
export const dynamic = 'force-dynamic';

/** Seletor de modos de duelo (e do treino). Com um duelo em andamento, volta direto para ele. */
export default async function DuelsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const live = await activeDuel(user.id);
  if (live) redirect(`/duels/${live.id}`);
  const teacher = isTeacher(user);
  const [eligible, wins, losses] = await Promise.all([canDuel(user), teacher ? 0 : duelWins(user.id), teacher ? 0 : duelLosses(user.id)]);
  return <div className="duel-pages text-[#E8E8E8]"><Navbar user={user} /><DuelHub eligible={eligible} teacher={teacher} wins={wins} losses={losses} /></div>;
}
