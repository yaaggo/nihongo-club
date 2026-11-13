// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ user: null as null | { id: string }, record: vi.fn() }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => state.user }));
vi.mock('@/lib/flashcards/service', () => ({ gradeFlashcardReview: state.record }));
import { POST } from '../route';

const valid = {reviewId:'00000000-0000-4000-8000-000000000001',direction:'jp-pt',value:'amor'};
const post = (body: unknown) => POST(new Request('http://localhost/api/flashcards/review', { method: 'POST', headers: {'content-type':'application/json'}, body: typeof body === 'string' ? body : JSON.stringify({...valid,...body as object}) }));
beforeEach(() => { state.user = { id: 'u1' }; state.record.mockReset().mockResolvedValue({ seen: 1, box: 1 }); });

describe('API de resposta dos flashcards', () => {
  it('exige login', async () => {
    state.user = null;
    expect((await post({ wordId: 'w', correct: true })).status).toBe(401);
    expect(state.record).not.toHaveBeenCalled();
  });
  it('valida o corpo', async () => {
    for (const bad of [{}, { wordId: 1, correct: true }, { wordId: 'w', direction:'bad' }, { wordId: 'w', value:5 }, { wordId: 'x'.repeat(101), correct: true }, 'isto nao e json']) {
      expect((await post(bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect(state.record).not.toHaveBeenCalled();
  });
  it('registra a resposta da própria pessoa e devolve as estatísticas novas', async () => {
    const response = await post({ wordId: 'word-ai', correct: false });
    expect(response.status).toBe(200);
    expect(state.record).toHaveBeenCalledWith('u1', {wordId:'word-ai',reviewId:valid.reviewId,direction:'jp-pt',value:'amor'});
    expect((await response.json()).stat).toEqual({ seen: 1, box: 1 });
  });
  it('modo de confiança: grava a nota informada (method self) sem texto para conferir', async () => {
    expect((await post({ wordId: 'word-ai', value: '', method: 'self', correct: true })).status).toBe(200);
    expect(state.record).toHaveBeenCalledWith('u1', expect.objectContaining({ wordId: 'word-ai', value: '', selfCorrect: true }));
  });
  it('rejeita método desconhecido ou autoavaliação sem nota', async () => {
    expect((await post({ wordId: 'word-ai', method: 'outro', correct: true })).status).toBe(400);
    expect((await post({ wordId: 'word-ai', method: 'self' })).status).toBe(400);
    expect(state.record).not.toHaveBeenCalled();
  });
  it('palavra inexistente é 404 e falha do banco é 503', async () => {
    state.record.mockResolvedValueOnce(null);
    expect((await post({ wordId: 'nao-existe', correct: true })).status).toBe(404);
    state.record.mockRejectedValueOnce(new Error('banco'));
    expect((await post({ wordId: 'word-ai', correct: true })).status).toBe(503);
  });
});
