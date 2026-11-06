import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as data from '@/lib/content/data';
import { KIND_CATALOG } from '@/lib/exercises/kind-catalog';
import { QuestionSandboxView } from '../QuestionSandboxView';
import { POST } from '@/app/api/admin/sandbox/route';

vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => ({ id: 'u', username: 'admin', display_name: 'Admin', avatar_url: null }) }));
vi.mock('@/lib/content/repository', async () => ({ getContent: async () => await import('@/lib/content/data') }));

const calls: Array<{ kind: string; moduleId: string }> = [];
beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return POST(new Request('http://localhost/api/admin/sandbox', init));
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const view = () => render(<QuestionSandboxView modules={data.MODULES} stages={data.STAGES} />);

describe('laboratório de exercícios (tela do admin)', () => {
  it('renderiza uma instância do primeiro tipo com assunto aleatório', async () => {
    view();
    await waitFor(() => expect(screen.getByText(/Assunto sorteado/)).toBeTruthy());
    expect(calls[0].moduleId).toBe('random');
    expect(screen.getByLabelText('Pré-visualização').textContent).not.toMatch(/Gerando/);
  });

  it('troca de tipo gera outra instância desse tipo e "Ver resposta" revela o gabarito', async () => {
    view();
    await waitFor(() => screen.getByText(/Assunto sorteado/));
    fireEvent.change(screen.getByLabelText('Tipo de exercício'), { target: { value: 'meaning-word-wires' } });
    await waitFor(() => expect(calls.at(-1)?.kind).toBe('meaning-word-wires'));
    await waitFor(() => expect(screen.getByText(KIND_CATALOG['meaning-word-wires'].description)).toBeTruthy());
    await waitFor(() => expect(screen.getByRole('button', { name: /Ver resposta/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Ver resposta/ }));
    expect(document.querySelector('strong[lang="ja"]')?.textContent).toMatch(/↔/);
    fireEvent.click(screen.getByRole('button', { name: /Ocultar resposta/ }));
    expect(document.querySelector('strong[lang="ja"]')).toBeNull();
  });

  it('permite escolher um assunto específico e gerar outro', async () => {
    view();
    await waitFor(() => screen.getByText(/Assunto sorteado/));
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'hiragana-linha-k' } });
    await waitFor(() => expect(calls.at(-1)?.moduleId).toBe('hiragana-linha-k'));
    const before = calls.length;
    fireEvent.click(screen.getByRole('button', { name: /Gerar outro/ }));
    await waitFor(() => expect(calls.length).toBe(before + 1));
  });

  it('mostra o erro da API quando não há conteúdo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Sem conteúdo.' }), { status: 422 })));
    view();
    expect((await screen.findByRole('alert')).textContent).toContain('Sem conteúdo.');
  });
});
