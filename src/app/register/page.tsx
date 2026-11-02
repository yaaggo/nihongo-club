import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { RegisterForm } from '@/components/auth/RegisterForm';


export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-[#101114]">
      <RegisterForm />
    </main>
  );
}
