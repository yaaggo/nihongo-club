import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { Navbar } from '@/components/ui/Navbar';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

export const metadata = {
  title: 'Painel do Administrador | Nihongo Club',
  description: 'Gestão de módulos, análise de desempenho de alunos e sandbox de exercícios.',
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  if (user.username !== 'admin') {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen text-[#E8E8E8] relative flex flex-col">
      <Navbar user={user} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <AdminDashboard user={user} />
      </main>
    </div>
  );
}
