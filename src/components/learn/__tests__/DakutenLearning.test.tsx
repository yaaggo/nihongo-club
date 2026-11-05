import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LearnFlashcards } from '../LearnFlashcards';
import { DAKUTEN_CHARACTERS } from '@/lib/content/dakuten';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('Dakuten learning', () => {
  it('teaches five characters, asks for practice and saves only after the five correct answers', async () => {
    const fetchMock = vi.fn(async (...args: [RequestInfo | URL, RequestInit?]) => { void args; return {ok:true,json:async()=>({allDone:false})}; }); vi.stubGlobal('fetch',fetchMock);
    render(<LearnFlashcards characters={DAKUTEN_CHARACTERS.slice(0,5)} moduleTitle="Dakuten" stageSlug="hiragana" moduleId="hiragana-dakuten" dakutenGroupId="g"/>);
    expect(screen.getByText('がくせい')).toBeDefined();
    for (let i=0;i<4;i++) fireEvent.click(screen.getByRole('button',{name:'Próximo caractere'}));
    fireEvent.click(screen.getByRole('button',{name:'Ir para a prática'}));
    expect(screen.getByText('Transforme o som')).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'ぎ'}));
    expect(screen.getByText('Tente outra opção.')).toBeDefined();
    expect((screen.getByRole('button',{name:/Próxima/}) as HTMLButtonElement).disabled).toBe(true);
    for (const [i, kana] of ['が','ぎ','ぐ','げ','ご'].entries()) {
      fireEvent.click(screen.getByRole('button',{name:kana}));
      fireEvent.click(screen.getByRole('button',{name:i===4 ? /Concluir família/ : /Próxima/}));
    }
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledOnce());
    expect(fetchMock.mock.calls[0][0]).toContain('/dakuten-group');
    expect(await screen.findByText('Linha G estudada!')).toBeDefined();
    expect(screen.getByRole('link',{name:/Próximo: Linha Z/}).getAttribute('href')).toContain('grupo=z');
  });
});
