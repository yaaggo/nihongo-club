import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { flashcardDeck, flashcardStats } from '@/lib/flashcards/service';
import { MiniFlashcards, type MiniShell } from '@/components/flashcards/mini/MiniFlashcards';

export const metadata: Metadata = { title: 'Flashcards · NihongoClimb', robots: { index: false } };
export const viewport: Viewport = { themeColor: '#07070a' };

const SHELLS: readonly MiniShell[] = ['pip', 'popup', 'desktop'];

/**
 * Janelinha de flashcards: aberta pelo Picture-in-Picture (`?shell=pip`), pelo popup (`?shell=popup`) ou pelo app desktop
 * (`?shell=desktop`). Mesma sessão do site: sem login, vai para o login e volta para cá.
 */
export default async function MiniFlashcardsPage({ searchParams }: { searchParams: Promise<{ shell?: string }> }) {
  const { shell } = await searchParams;
  const kind = SHELLS.includes(shell as MiniShell) ? shell as MiniShell : 'page';
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/flashcards/mini${kind === 'page' ? '' : `?shell=${kind}`}`)}`);
  const [{ words, modules }, stats] = await Promise.all([flashcardDeck(user), flashcardStats(user.id)]);
  return <MiniFlashcards userId={user.id} words={words} modules={modules} initialStats={stats} shell={kind}/>;
}
