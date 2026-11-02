import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { LoginForm } from '@/components/auth/LoginForm';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-[#0B0C0F]">
      {/* Imagem de Fundo Japonesa Noturna */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat z-0"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />
      {/* Camada Atmosférica Escura garantindo legibilidade e mantendo visíveis o Monte Fuji, a Lua Vermelha e o Torii */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B0C0F]/70 via-[#0B0C0F]/60 to-[#0B0C0F]/85 z-0" />

      {/* Conteúdo Centralizado */}
      <div className="relative z-10 w-full flex items-center justify-center py-8">
        <LoginForm />
      </div>
    </main>
  );
}
