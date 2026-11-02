import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { LoginForm } from '@/components/auth/LoginForm';


export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-[#101114]">
      <LoginForm />
    </main>
  );
}
