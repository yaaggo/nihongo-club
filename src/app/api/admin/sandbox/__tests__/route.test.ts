// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as data from '@/lib/content/data';
import { QUESTION_DIFFICULTY, type QuestionKind } from '@/lib/exercises/difficulty';
import { isClientAnswerCorrect } from '@/lib/exercises/answers';
import { POST } from '../route';

const session = vi.hoisted(() => ({ username: 'admin' as string | null }));
const content = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => session.username ? { id: 'u', username: session.username, display_name: 'U', avatar_url: null } : null }));
vi.mock('@/lib/content/repository', () => ({ getContent: async () => content.current }));

const call = (body: unknown) => POST(new Request('http://localhost/api/admin/sandbox', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const kinds = Object.keys(QUESTION_DIFFICULTY) as QuestionKind[];

beforeEach(() => { session.username = 'admin'; content.current = data; });

describe('laboratório de exercícios (API do admin)', () => {
  it('só responde ao administrador', async () => {
    session.username = 'aluno';
    expect((await call({ kind: 'char-choice-romaji' })).status).toBe(403);
    session.username = null;
    expect((await call({ kind: 'char-choice-romaji' })).status).toBe(403);
  });

  it('rejeita pedido inválido, tipo desconhecido e assunto inexistente', async () => {
    expect((await call('{')).status).toBe(400);
    expect((await call({ kind: 'nao-existe' })).status).toBe(400);
    expect((await call({})).status).toBe(400);
    expect((await call({ kind: 'char-choice-romaji', moduleId: 'nao-existe' })).status).toBe(400);
  });

  it.each(kinds)('gera uma instância real do tipo %s com assunto aleatório', async kind => {
    const response = await call({ kind, moduleId: 'random' });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.kind).toBe(kind);
    expect(body.question.kind).toBe(kind);
    expect(body.difficulty).toBe(QUESTION_DIFFICULTY[kind]);
    expect(body.module.title).toBeTruthy();
    expect(body.answer).toBeTruthy();
    // O cliente nunca recebe o gabarito dentro da pergunta; ele vem à parte, só para o admin.
    expect(body.question).not.toHaveProperty('accepted');
    expect(body.question).not.toHaveProperty('correctAnswer');
    expect(data.MODULES.some(module => module.id === body.module.id && module.is_available)).toBe(true);
  });

  it('a resposta mostrada para o admin corresponde à pergunta (nos tipos de escolha)', async () => {
    const body = await (await call({ kind: 'word-choice-meaning', moduleId: 'random' })).json();
    expect(body.question.options).toContain(body.answer);
    expect(isClientAnswerCorrect(body.question.format, body.answer, body.question.acceptedHashes)).toBe(true);
  });

  it('nos fios, descreve os pares certos e usa os dois lados do tipo', async () => {
    const body = await (await call({ kind: 'meaning-word-wires', moduleId: 'random' })).json();
    expect(body.answer.split('·')).toHaveLength(4);
    expect(body.answer).toContain('↔');
  });

  it('usa o assunto escolhido e varia o assunto no modo aleatório', async () => {
    const chosen = await (await call({ kind: 'char-type-romaji', moduleId: 'hiragana-linha-k' })).json();
    expect(chosen.module.id).toBe('hiragana-linha-k');
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) seen.add((await (await call({ kind: 'char-type-romaji', moduleId: 'random' })).json()).module.id);
    expect(seen.size).toBeGreaterThan(3);
  });

  it('informa quando o assunto não tem conteúdo para o tipo', async () => {
    const small = { ...data, MODULES: [{ ...data.MODULES[0], id: 'pequeno', is_available: true }], CHARACTERS: data.CHARACTERS.filter(c => c.module_id === data.MODULES[0].id).slice(0, 3).map(c => ({ ...c, module_id: 'pequeno' })), WORDS: [] };
    content.current = small;
    const response = await call({ kind: 'char-wires', moduleId: 'pequeno' });
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatch(/conteúdo suficiente/);
  });
});
