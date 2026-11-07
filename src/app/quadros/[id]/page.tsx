import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getBoard } from '@/lib/boards/service';
import { BoardRoom } from '@/components/boards/BoardRoom';

export const metadata: Metadata = { title: 'Quadro | NihongoClimb' };
export const dynamic = 'force-dynamic';

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { id } = await params;
  const board = await getBoard(id).catch(() => null);
  if (!board) redirect('/quadros?aviso=missing');
  if (board.banned.includes(user.id)) redirect('/quadros?aviso=banned');
  return <BoardRoom key={board.id} board={{ id: board.id, name: board.name, ownerId: board.owner.id, muted: board.muted, kind: board.kind }}
    me={{ id: user.id, name: user.display_name || user.username, avatar: user.avatar_url }} backHref="/quadros" />;
}
