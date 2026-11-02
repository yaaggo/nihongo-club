import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { LoginForm } from '@/components/auth/LoginForm';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 overflow-hidden bg-[#101114]">
      {/* Imagem de Fundo Japonesa Noturna */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat z-0 scale-100"
        style={{ backgroundImage: `url('/images/japanese-night-bg.webp')` }}
      />
      {/* Camada Atmosférica Escura idêntica à referência oficial */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] z-0" />

      {/* Card de Login Centralizado */}
      <div className="relative z-10 w-full flex items-center justify-center py-6">
        <LoginForm />
      </div>
    </main>
  );
}
