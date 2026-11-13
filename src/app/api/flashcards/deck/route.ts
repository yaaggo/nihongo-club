import { observeRoute } from '@/lib/observability';
import { getCurrentUser } from '@/lib/auth/get-user';
import { flashcardDeck, flashcardStats } from '@/lib/flashcards/service';
import { RequestError, requestErrorResponse } from '@/lib/http/request';

/**
 * Baralho da pessoa logada: as palavras já vistas, os módulos e as estatísticas de repetição espaçada.
 * Usado pelo app desktop (`desktop/`), que não renderiza as páginas do site; as respostas voltam por `POST /api/flashcards/review`.
 */
async function handleGET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Não autorizado.', 401);
    const [{ words, modules }, stats] = await Promise.all([flashcardDeck(user), flashcardStats(user.id)]);
    return Response.json({ user: { id: user.id, username: user.username, displayName: user.display_name ?? user.username }, words, modules, stats }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return requestErrorResponse(error, 'Não foi possível carregar os flashcards.'); }
}

export const GET = observeRoute('flashcard.deck', handleGET);
