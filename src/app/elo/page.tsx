import { redirect } from 'next/navigation';

/** A tela de Elo foi removida: as revisões agora ficam em Aprender. Mantém links antigos funcionando. */
export default function EloPage() {
  redirect('/stage/hiragana');
}
