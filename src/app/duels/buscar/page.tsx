import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { canDuel } from '@/lib/duels/service';
import { DuelArena } from '@/components/duels/DuelArena';

export const metadata: Metadata = { title: 'Buscar duelo | NihongoClimb' };
export const dynamic = 'force-dynamic';

/** Fila do modo escolhido no seletor (`?modo=quiz|typing`). */
export default async function DuelSearchPage({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { modo } = await searchParams;
  return <DuelArena eligible={await canDuel(user)} mode={modo === 'typing' || modo === 'karuta' ? modo : 'quiz'} />;
}
