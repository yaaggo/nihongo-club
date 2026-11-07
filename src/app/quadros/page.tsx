import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { listBoards, type BoardSummary } from '@/lib/boards/service';
import { Navbar } from '@/components/ui/Navbar';
import { BoardsLobby } from '@/components/boards/BoardsLobby';

export const metadata: Metadata = { title: 'Quadros | NihongoClimb' };
export const dynamic = 'force-dynamic';

export default async function BoardsPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { aviso } = await searchParams;
  let boards: BoardSummary[] = [];
  try { boards = await listBoards(); } catch (error) { console.error('Boards unavailable:', error); }
  return <div className="text-[#E8E8E8]"><Navbar user={user}/><BoardsLobby initial={boards} notice={aviso}/></div>;
}
