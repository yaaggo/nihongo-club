import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { flashcardStats, learnedWords } from '@/lib/flashcards/service';
import { FlashcardsStudy } from '@/components/flashcards/FlashcardsStudy';

export const metadata: Metadata = { title: 'Flashcards | NihongoClimb' };

export default async function FlashcardsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const [words, stats] = await Promise.all([learnedWords(user), flashcardStats(user.id)]);
  return <FlashcardsStudy words={words} initialStats={stats} backHref="/stage/hiragana" />;
}
