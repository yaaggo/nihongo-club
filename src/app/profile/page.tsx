import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getProfileOverview } from '@/lib/profile/service';
import { Navbar } from '@/components/ui/Navbar';
import { ProfileView } from '@/components/profile/ProfileView';
export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const data = await getProfileOverview(user.id);
  if (!data) redirect('/login');
  return <div className="min-h-screen"><Navbar user={user}/><ProfileView data={data} owner/></div>;
}
