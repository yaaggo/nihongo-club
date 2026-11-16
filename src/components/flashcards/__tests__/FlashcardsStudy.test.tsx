import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FlashcardsStudy } from '../FlashcardsStudy';
import { MiniFlashcards } from '../mini/MiniFlashcards';
import { playSfx } from '@/lib/audio/sfx';
import { playJapaneseText } from '@/lib/audio/speech';
import type { FlashWord } from '@/lib/flashcards/deck';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn(), getSfxSettings: () => ({ enabled: true, volume: 0.6 }), setSfxSettings: vi.fn(), subscribeSfx: () => () => {} }));
vi.mock('@/lib/audio/speech', () => ({ playJapaneseText: vi.fn(), preloadJapaneseText: vi.fn() }));

const WORDS: FlashWord[] = [
  { id: 'w-ai', kana: 'あい', romaji: 'ai', meaning: 'amor', aliases: ['o amor'] },
  { id: 'w-ie', kana: 'いえ', romaji: 'ie', meaning: 'casa', aliases: ['lar'] },
  { id: 'w-ue', kana: 'うえ', romaji: 'ue', meaning: 'em cima', aliases: [] },
  { id: 'w-ao', kana: 'あお', romaji: 'ao', meaning: 'azul', aliases: [] },
  { id: 'w-oi', kana: 'おい', romaji: 'oi', meaning: 'sobrinho', aliases: [] },
];
const fetchMock = vi.fn();
const prompt = () => document.querySelector('.fc-face.is-front')!.textContent!.trim();
const frontKana = () => !!document.querySelector('.fc-face.is-front .fc-kana');
const openSettings = () => fireEvent.click(screen.getByRole('button', { name: /Configurações/ }));
const currentWord = () => WORDS.find((w) => w.kana === prompt() || w.meaning === prompt())!;
function seed(initial: number) { let state = initial; vi.spyOn(Math, 'random').mockImplementation(() => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32)); }
async function typeAnswer(text: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Confirmar/ })); });
}
const reviews = () => fetchMock.mock.calls.map(([, init]) => { const {wordId,correct}=JSON.parse(init.body as string) as {wordId:string;correct:boolean};return {wordId,correct}; });
async function mount(words = WORDS, stats = {}) { await act(async () => { render(<FlashcardsStudy words={words} initialStats={stats} backHref="/stage/hiragana"/>); }); }
const settle = () => act(async () => { vi.advanceTimersByTime(900); });

beforeEach(() => {
  vi.useFakeTimers(); seed(42); fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal('fetch', fetchMock); localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.mocked(playSfx).mockClear(); vi.mocked(playJapaneseText).mockClear(); });

describe('flashcards de palavras', () => {
  it('mostra o hiragana, o contador e o seletor de modo, e começa em japonês → português', async () => {
    await mount();
    expect(frontKana()).toBe(true);
    expect(screen.getByLabelText('Palavra 1 de 5')).toBeDefined();
    expect(screen.getByRole('heading', { name: /Flashcards/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Modo dos flashcards: Japonês → Português/ })).toBeDefined();
    expect(screen.getByPlaceholderText('Digite a tradução...')).toBeDefined();
  });
  it('ao errar mostra a resposta certa e ESPERA o clique (não avança sozinho); Continuar passa para a próxima', async () => {
    await mount();
    const first = currentWord();
    await typeAnswer('zzz');
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    expect(screen.getByRole('alert').textContent).toContain(first.meaning);
    expect(screen.getByRole('alert').textContent).toContain('zzz');
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(screen.getByRole('alert')).toBeDefined();
    expect(prompt()).toBe(first.kana);
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(prompt()).not.toBe(first.kana);
    expect(reviews()).toEqual([{ wordId: first.id, correct: false }]);
  });
  it('Enter também continua depois de um erro', async () => {
    await mount();
    const first = currentWord();
    await typeAnswer('zzz');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(prompt()).not.toBe(first.kana);
  });
  it('ao acertar toca o som de acerto e segue sozinho em instantes; sem acento nem maiúsculas', async () => {
    await mount();
    const first = currentWord();
    await typeAnswer(first.meaning.toUpperCase());
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    expect(screen.getByText(/Certo!/)).toBeDefined();
    await settle();
    expect(screen.queryByText(/Certo!/)).toBeNull();
    expect(prompt()).not.toBe(first.kana);
    expect(reviews()).toEqual([{ wordId: first.id, correct: true }]);
  });
  it('uma rodada passa por TODAS as palavras, cada uma uma vez, e termina com o resumo; a próxima rodada recomeça com todas', async () => {
    await mount();
    const asked: string[] = [];
    for (let i = 0; i < WORDS.length; i++) { const word = currentWord(); asked.push(word.id); await typeAnswer(word.meaning); await settle(); }
    expect([...asked].sort()).toEqual(WORDS.map((w) => w.id).sort());
    expect(screen.getByText('5 de 5 de primeira')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Próxima rodada/ }));
    const second: string[] = [];
    for (let i = 0; i < WORDS.length; i++) { const word = currentWord(); second.push(word.id); await typeAnswer(word.meaning); await settle(); }
    expect([...second].sort()).toEqual(WORDS.map((w) => w.id).sort());
  });
  it('a palavra errada volta algumas cartas depois, ainda na mesma rodada, e só a primeira tentativa conta para a repetição espaçada', async () => {
    await mount();
    const first = currentWord();
    await typeAnswer('zzz'); fireEvent.keyDown(window, { key: 'Enter' });
    let comeback = -1;
    for (let i = 1; i <= WORDS.length + 2; i++) {
      const word = currentWord();
      if (word.id === first.id) { comeback = i; expect(screen.getByLabelText('Revendo uma que você errou')).toBeDefined(); await typeAnswer(word.meaning); await settle(); break; }
      await typeAnswer(word.meaning); await settle();
    }
    expect(comeback).toBeGreaterThan(1);
    expect(reviews().filter((r) => r.wordId === first.id)).toEqual([{ wordId: first.id, correct: false }]);
  });
  it('mostra no resumo as palavras que errou de primeira', async () => {
    await mount(WORDS.slice(0, 2));
    const missed = currentWord();
    await typeAnswer('zzz'); fireEvent.keyDown(window, { key: 'Enter' });
    for (let i = 0; i < 4 && !screen.queryByText(/de primeira/); i++) { const word = currentWord(); await typeAnswer(word.meaning); await settle(); }
    expect(screen.getByText('1 de 2 de primeira')).toBeDefined();
    expect(document.querySelector('.fc-missed')!.textContent).toContain(missed.kana);
  });
  it('português → romaji: mostra o significado, aceita o romaji e lembra a escolha', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: /Modo dos flashcards/ }));
    fireEvent.click(screen.getByRole('button', { name: /Português → Romaji/ }));
    expect(localStorage.getItem('nihongo-flash-mode')).toBe('pt-ro');
    expect(frontKana()).toBe(false);
    expect(screen.getByPlaceholderText('Digite em romaji...')).toBeDefined();
    const word = currentWord();
    await typeAnswer(word.romaji.toUpperCase());
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    cleanup(); await mount();
    expect(frontKana()).toBe(false);
  });
  it('português → romaji: ao errar mostra o romaji certo e o hiragana', async () => {
    localStorage.setItem('nihongo-flash-mode', 'pt-ro');
    await mount();
    const word = currentWord();
    await typeAnswer('nada');
    const panel = screen.getByRole('alert').textContent!;
    expect(panel).toContain(word.romaji); expect(panel).toContain(word.kana);
  });
  it('"os dois" alterna entre japonês → português e português → romaji', async () => {
    localStorage.setItem('nihongo-flash-mode', 'both');
    await mount();
    const directions = new Set<string>();
    for (let i = 0; i < WORDS.length; i++) {
      const inJapanese = frontKana(); directions.add(inJapanese ? 'jp' : 'pt');
      const word = currentWord();
      await typeAnswer(inJapanese ? word.meaning : word.romaji); await settle();
    }
    expect(directions).toEqual(new Set(['jp', 'pt']));
  });
  it('sem palavras aprendidas mostra o aviso e o caminho de volta, sem cartas', async () => {
    await mount([]);
    expect(screen.getByRole('heading', { name: /ainda estão vazios/ })).toBeDefined();
    expect(document.body.textContent).toContain('Palavras');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getAllByRole('link').some((link) => link.getAttribute('href') === '/stage/hiragana')).toBe(true);
  });
  it('não aceita resposta vazia', async () => {
    await mount();
    expect((screen.getByRole('button', { name: /Confirmar/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('voz automática (interruptor)', () => {
  const voiceSwitch = () => { if (!screen.queryByRole('dialog')) openSettings(); return screen.getByRole('switch', { name: 'Voz automática' }); };
  it('começa ligada (vermelha) e fala cada palavra em hiragana que aparece', async () => {
    await mount();
    expect(voiceSwitch().getAttribute('aria-checked')).toBe('true');
    expect(voiceSwitch().className).toContain('is-on');
    expect(playJapaneseText).toHaveBeenLastCalledWith(currentWord().kana);
    const before = vi.mocked(playJapaneseText).mock.calls.length;
    await typeAnswer(currentWord().meaning);
    await settle();
    expect(vi.mocked(playJapaneseText).mock.calls.length).toBe(before + 1);   // a próxima palavra falou uma vez
  });
  it('desligado (cinza), não fala nada e a escolha fica lembrada', async () => {
    await mount();
    vi.mocked(playJapaneseText).mockClear();
    fireEvent.click(voiceSwitch());
    expect(voiceSwitch().getAttribute('aria-checked')).toBe('false');
    expect(voiceSwitch().className).toContain('is-off');
    await typeAnswer(currentWord().meaning); await settle();
    expect(playJapaneseText).not.toHaveBeenCalled();
    cleanup();
    await mount();
    expect(voiceSwitch().getAttribute('aria-checked')).toBe('false');
  });
  it('em português → romaji, fala o hiragana quando a resposta o revela', async () => {
    localStorage.setItem('nihongo-flash-mode', 'pt-ro');
    await mount();
    expect(playJapaneseText).not.toHaveBeenCalled();
    const word = currentWord();
    await typeAnswer(word.romaji);
    expect(playJapaneseText).toHaveBeenLastCalledWith(word.kana);
  });
});

describe('ciclo contínuo (interruptor)', () => {
  const loopSwitch = () => { if (!screen.queryByRole('dialog')) openSettings(); return screen.getByRole('switch', { name: 'Repetir sem parar' }); };
  const finishRound = async () => { for (let i = 0; i < WORDS.length; i++) { await typeAnswer(currentWord().meaning); await settle(); } };
  it('começa desligado (cinza) e o fim da rodada mostra o resumo', async () => {
    await mount();
    expect(loopSwitch().getAttribute('aria-checked')).toBe('false');
    expect(loopSwitch().className).toContain('is-off');
    await finishRound();
    expect(screen.getByText(/de primeira/)).toBeDefined();
  });
  it('ligado (vermelho), recomeça sozinho sem resumo nem Enter, e a escolha fica lembrada', async () => {
    await mount();
    fireEvent.click(loopSwitch());
    expect(loopSwitch().className).toContain('is-on');
    await finishRound();
    expect(screen.queryByText(/de primeira/)).toBeNull();
    expect(screen.getByLabelText('Palavra 1 de 5')).toBeDefined();
    expect(screen.getByRole('textbox')).toBeDefined();
    cleanup();
    await mount();
    expect(loopSwitch().getAttribute('aria-checked')).toBe('true');
  });
});

describe('romaji que vira hiragana ao digitar', () => {
  it('em português → romaji, cada letra digitada aparece como hiragana e o envio confere o hiragana', async () => {
    localStorage.setItem('nihongo-flash-mode', 'pt-ro');
    await mount();
    const word = currentWord();
    const box = screen.getByRole('textbox') as HTMLInputElement;
    for (const key of word.romaji) fireEvent.change(box, { target: { value: box.value + key } });
    expect(box.value).toBe(word.kana);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Confirmar/ })); });
    expect(playSfx).toHaveBeenLastCalledWith('correct');
  });
  it('hiragana errado mostra o hiragana certo', async () => {
    localStorage.setItem('nihongo-flash-mode', 'pt-ro');
    await mount();
    const word = currentWord();
    await typeAnswer('ka');
    expect(screen.getByRole('alert').textContent).toContain('か');
    expect(screen.getByRole('alert').textContent).toContain(word.kana);
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('modo "os dois": duas passagens', () => {
  it('a rodada tem 2 cartas por palavra, alternando as direções, e cada palavra aparece nas duas', async () => {
    localStorage.setItem('nihongo-flash-mode', 'both');
    await mount();
    expect(screen.getByLabelText('Palavra 1 de 10')).toBeDefined();
    const seen: string[] = [];
    for (let i = 0; i < WORDS.length * 2; i++) {
      const inJapanese = frontKana();
      const word = currentWord();
      seen.push(`${word.id}:${inJapanese ? 'jp' : 'pt'}`);
      await typeAnswer(inJapanese ? word.meaning : word.romaji); await settle();
    }
    seen.forEach((entry, index) => { if (index) expect(entry.split(':')[1]).not.toBe(seen[index - 1].split(':')[1]); });
    for (const word of WORDS) { expect(seen).toContain(`${word.id}:jp`); expect(seen).toContain(`${word.id}:pt`); }
    expect(screen.getByText('10 de 10 de primeira')).toBeDefined();
  });

  describe('seletor de módulos', () => {
    const MIXED: FlashWord[] = WORDS.map((word, index) => ({ ...word, moduleId: index < 3 ? 'vogais' : 'linha-k' }));
    const MODULES = [
      { id: 'vogais', title: 'Vogais', kana: 'あ', words: 3, unlocked: true },
      { id: 'linha-k', title: 'Linha K', kana: 'か', words: 2, unlocked: true },
      { id: 'linha-s', title: 'Linha S', kana: 'さ', words: 4, unlocked: false },
    ];
    const mountMixed = () => act(async () => { render(<FlashcardsStudy words={MIXED} modules={MODULES} initialStats={{}} backHref="/stage/hiragana"/>); });
    const openMenu = () => { openSettings(); fireEvent.click(screen.getByRole('button', { name: /Módulos das palavras/ })); };

    it('fica nas Configurações, começa em "Todos" e lista os módulos (bloqueado desabilitado com explicação)', async () => {
      await mountMixed();
      openSettings();
      expect(screen.getByRole('button', { name: /Módulos das palavras: Todos/ })).toBeDefined();
      expect(screen.getByLabelText('Palavra 1 de 5')).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: /Módulos das palavras/ }));
      expect((screen.getByRole('checkbox', { name: /Vogais/ }) as HTMLInputElement).disabled).toBe(false);
      const locked = screen.getByRole('checkbox', { name: /Linha S/ }) as HTMLInputElement;
      expect(locked.disabled).toBe(true);
      expect(screen.getByText('Chegue à prática com ajuda para liberar')).toBeDefined();
    });
    it('marcar um módulo deixa só as palavras dele na rodada e lembra a escolha', async () => {
      await mountMixed();
      openMenu();
      await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: /Linha K/ })); });
      expect(screen.getByLabelText('Palavra 1 de 2')).toBeDefined();
      expect(['あお', 'おい']).toContain(prompt());
      expect(JSON.parse(localStorage.getItem('nihongo-flash-modules')!)).toEqual(['linha-k']);
      await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: /Vogais/ })); });
      expect(screen.getByLabelText('Palavra 1 de 5')).toBeDefined();
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Usar todos os módulos' })); });
      expect(JSON.parse(localStorage.getItem('nihongo-flash-modules')!)).toEqual([]);
    });
    it('abre com a escolha salva, ignorando módulos bloqueados', async () => {
      localStorage.setItem('nihongo-flash-modules', JSON.stringify(['vogais', 'linha-s']));
      await mountMixed();
      openSettings();
      expect(screen.getByRole('button', { name: /Módulos das palavras: Vogais/ })).toBeDefined();
      expect(screen.getByLabelText('Palavra 1 de 3')).toBeDefined();
      expect(['あい', 'いえ', 'うえ']).toContain(prompt());
    });
  });
});

describe('página: só escrita', () => {
  it('as setas não revelam nada e não existe interruptor de escrita, mesmo com a janelinha em modo de confiança', async () => {
    localStorage.setItem('nihongo-flash-writing', 'off');
    await mount();
    const word = currentWord();
    expect(screen.getByRole('textbox')).toBeDefined();
    await act(async () => { fireEvent.keyDown(window, { key: 'ArrowUp' }); fireEvent.keyDown(window, { key: 'ArrowRight' }); });
    expect(prompt()).toBe(word.kana);
    expect(document.querySelector('.fc-face.is-back')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    openSettings();
    expect(screen.queryByRole('switch', { name: 'Escrever a resposta' })).toBeNull();
  });
});

describe('janelinha: modo de confiança (sem escrever)', () => {
  const key = (k: string) => act(async () => { fireEvent.keyDown(window, { key: k }); });
  const mount = async (words = WORDS) => { await act(async () => { render(<MiniFlashcards words={words} initialStats={{}} userId="u1" shell="popup"/>); }); };
  const revealed = () => document.querySelector('.fc-prompt')!.getAttribute('data-revealed');
  const bodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string) as { wordId: string; correct: boolean; method?: string; value: string });
  beforeEach(() => { localStorage.setItem('nihongo-flash-writing', 'off'); });

  it('não mostra campo; ↑ transforma a palavra na resposta e ↑ de novo volta (espaço não faz nada)', async () => {
    await mount();
    const word = currentWord();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(revealed()).toBe('false');
    await key(' ');
    expect(revealed()).toBe('false');
    await key('ArrowUp');
    expect(revealed()).toBe('true');
    expect(document.querySelector('.fc-face.is-back')!.textContent).toBe(word.meaning);
    expect(document.querySelector('.fc-reveal-line')!.textContent).toContain(word.romaji);
    await key('ArrowUp');
    expect(revealed()).toBe('false');
    expect(prompt()).toBe(word.kana);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('→ conta acerto como autoavaliação e segue sozinho', async () => {
    await mount();
    const word = currentWord();
    await key('ArrowRight');
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    await settle();
    expect(prompt()).not.toBe(word.kana);
    expect(bodies()).toEqual([expect.objectContaining({ wordId: word.id, correct: true, method: 'self', value: '' })]);
  });
  it('← com a carta oculta mostra a resposta, conta erro e espera a próxima tecla', async () => {
    await mount();
    const word = currentWord();
    await key('ArrowLeft');
    expect(revealed()).toBe('true');
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(prompt()).toBe(word.kana);
    await key('ArrowRight');
    expect(prompt()).not.toBe(word.kana);
    expect(bodies()).toEqual([expect.objectContaining({ wordId: word.id, correct: false, method: 'self' })]);
  });
  it('depois de revelar, ← registra erro e já passa para a próxima', async () => {
    await mount();
    const word = currentWord();
    await key('ArrowUp'); await key('ArrowLeft');
    expect(prompt()).not.toBe(word.kana);
    expect(bodies()).toEqual([expect.objectContaining({ wordId: word.id, correct: false })]);
  });
  it('português → hiragana: ↑ revela o hiragana', async () => {
    localStorage.setItem('nihongo-flash-mode', 'pt-ro');
    await mount();
    const word = currentWord();
    expect(prompt()).toBe(word.meaning);
    await key('ArrowUp');
    expect(document.querySelector('.fc-face.is-back')!.textContent).toBe(word.kana);
  });
});

describe('pular', () => {
  it('na escrita, Pular conta como não sei e mostra a resposta', async () => {
    await mount();
    const word = currentWord();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Pular/ })); });
    expect(screen.getByRole('alert').textContent).toContain(word.meaning);
    expect(reviews()).toEqual([{ wordId: word.id, correct: false }]);
  });
});

describe('janelinha: faixa compacta', () => {
  const setHeight = (h: number) => act(async () => { Object.defineProperty(window, 'innerHeight', { configurable: true, value: h }); window.dispatchEvent(new Event('resize')); });
  afterEach(() => { Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 }); });
  it('com a escrita ligada, ao virar faixa a escrita desliga sozinha (as setas passam a carta) e religa ao crescer', async () => {
    await act(async () => { render(<MiniFlashcards words={WORDS} initialStats={{}} userId="u1" shell="popup"/>); });
    expect(screen.getByRole('textbox')).toBeDefined();
    const word = currentWord();
    await setHeight(140);
    expect(screen.queryByRole('textbox')).toBeNull();
    await act(async () => { fireEvent.keyDown(window, { key: 'ArrowRight' }); });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual(expect.objectContaining({ wordId: word.id, correct: true, method: 'self' }));
    expect(localStorage.getItem('nihongo-flash-writing')).not.toBe('off');
    await setHeight(420);
    expect(screen.getByRole('switch', { name: 'Escrever a resposta' }).getAttribute('aria-checked')).toBe('true');
  });
  it('na faixa o botão do menu some (não há painel que não caiba)', async () => {
    await act(async () => { render(<MiniFlashcards words={WORDS} initialStats={{}} userId="u1" shell="popup"/>); });
    expect(screen.getByRole('button', { name: 'Módulos, som e voz' })).toBeDefined();
    await setHeight(140);
    expect(screen.queryByRole('button', { name: 'Módulos, som e voz' })).toBeNull();
  });
});
