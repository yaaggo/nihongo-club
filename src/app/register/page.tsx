import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { RegisterForm } from '@/components/auth/RegisterForm';

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Card de Cadastro Centralizado */}
      <div className="relative z-10 w-full flex items-center justify-center py-6">
        <RegisterForm />
      </div>
    </main>
  );
}
