import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getProfileOverview } from '@/lib/profile/service';
import { Navbar } from '@/components/ui/Navbar';
import { ProfileView } from '@/components/profile/ProfileView';
export default async function PublicProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(userId)) notFound();
  const [user, data] = await Promise.all([getCurrentUser(), getProfileOverview(userId)]);
  if (!data) notFound();
  return <div className="min-h-screen">{user ? <Navbar user={user}/> : <nav className="profile-public-nav"><Link href="/">日 · NihongoClimb</Link><Link href="/login">Entrar no clube</Link></nav>}<ProfileView data={data} owner={user?.id === userId}/></div>;
}
