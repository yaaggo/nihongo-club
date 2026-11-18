import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { canDuel } from '@/lib/duels/service';
import { learnedWords } from '@/lib/flashcards/service';
import { extendKanaTypeDeck, KANA_TYPE_LOOKAHEAD, kanaTypeBank, shuffleKanaTypeWords } from '@/lib/duels/kana-type';
import { KanaType } from '@/components/duels/kana-type/KanaType';
import { KanaTypeHeader } from '@/components/duels/kana-type/KanaTypeHeader';

export const metadata: Metadata = { title: 'KanaType | NihongoClimb' };
export const dynamic = 'force-dynamic';

export default async function DuelPracticePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (!(await canDuel(user))) redirect('/duels');
  const bank = kanaTypeBank(await learnedWords(user));
  const initialDeck = extendKanaTypeDeck(shuffleKanaTypeWords(bank), bank, KANA_TYPE_LOOKAHEAD);
  return <div className="duel-pages"><KanaTypeHeader user={user} /><KanaType bank={bank} initialDeck={initialDeck} /></div>;
}
