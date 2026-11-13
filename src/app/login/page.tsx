import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { LoginForm } from '@/components/auth/LoginForm';
import { safeNextPath } from '@/lib/auth/next-path';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user) {
    redirect(next);
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Card de Login Centralizado */}
      <div className="relative z-10 w-full flex items-center justify-center py-6">
        <LoginForm next={next} />
      </div>
    </main>
  );
}
