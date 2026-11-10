import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { flashcardDeck, flashcardStats } from '@/lib/flashcards/service';
import { FlashcardsStudy } from '@/components/flashcards/FlashcardsStudy';

export const metadata: Metadata = { title: 'Flashcards | NihongoClimb' };

export default async function FlashcardsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const [{ words, modules }, stats] = await Promise.all([flashcardDeck(user), flashcardStats(user.id)]);
  return <FlashcardsStudy userId={user.id} words={words} modules={modules} initialStats={stats} backHref="/stage/hiragana" />;
}
