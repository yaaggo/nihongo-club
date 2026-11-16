import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { hashAnswer, sealAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import { soundRevealsAnswer } from '@/lib/exercises/difficulty';
import { QuestionStage } from '../QuestionStage';
import { SKIP_REVEAL_GUARD_MS } from '../QuestionAnswer';
import { choiceIndexForKey } from '../use-choice-shortcut';
import { ErrorPractice } from '../ErrorPractice';
import { ActivityFailure } from '../ActivityFailure';

vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock('next/image', () => ({ default: () => null }));
vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));
vi.mock('@/lib/audio/speech', () => ({ playJapaneseText: vi.fn(), preloadJapaneseText: vi.fn() }));

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const choice = (id: string, prompt: string, answer: string, options = ['a', 'i', 'u', 'e', 'o']): ClientQuestion => ({
  id, kind: 'char-choice-romaji', format: 'choice', type: 'char_to_romaji', prompt, audioPrompt: prompt, options, acceptedHashes: [hashAnswer(answer, 'choice')],
});
const typed = (id: string, prompt: string, answer: string): ClientQuestion => ({
  id, kind: 'char-type-romaji', format: 'typed', type: 'char_to_romaji', prompt, audioPrompt: prompt, options: [], acceptedHashes: [hashAnswer(answer, 'typed')], revealSealed: sealAnswer(answer),
});

describe('teclas numéricas nas alternativas', () => {
  it('1–9 são as nove primeiras e 0 é a décima', () => {
    expect(choiceIndexForKey('1')).toBe(0);
    expect(choiceIndexForKey('9')).toBe(8);
    expect(choiceIndexForKey('0')).toBe(9);
    for (const key of ['a', 'Enter', '!', '10', '']) expect(choiceIndexForKey(key)).toBeNull();
  });

  it('a tecla escolhe a alternativa daquela posição', () => {
    const onAnswer = vi.fn();
    render(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={onAnswer} fitViewport={false} />);
    fireEvent.keyDown(document.body, { key: '3' });
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('u');
  });

  it('não age sem alternativa naquela posição, com modificador, tecla segurada ou pergunta travada', () => {
    const onAnswer = vi.fn();
    const { rerender } = render(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={onAnswer} fitViewport={false} />);
    fireEvent.keyDown(document.body, { key: '6' });
    fireEvent.keyDown(document.body, { key: '1', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: '1', altKey: true });
    fireEvent.keyDown(document.body, { key: '1', repeat: true });
    rerender(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={onAnswer} fitViewport={false} disabled />);
    fireEvent.keyDown(document.body, { key: '1' });
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('não age com o foco num campo de digitação nem com um diálogo aberto por cima', () => {
    const onAnswer = vi.fn();
    render(<><input aria-label="campo" /><QuestionStage question={choice('q', 'う', 'u')} onAnswer={onAnswer} fitViewport={false} /></>);
    fireEvent.keyDown(screen.getByLabelText('campo'), { key: '1' });
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    try { fireEvent.keyDown(document.body, { key: '1' }); } finally { dialog.remove(); }
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: '1' });
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('as teclas de caracteres mostram o número do atalho sem mudar o nome do botão', () => {
    render(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={() => {}} fitViewport={false} />);
    const button = screen.getByRole('button', { name: 'u' });
    expect(button.querySelector('.choice-key')?.textContent).toBe('3');
    expect(button.querySelector('.choice-key')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Enter pula a espera depois de um erro de digitação', () => {
  it('só vale com o gabarito na tela e depois de um instante', () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const onSkip = vi.fn();
    const question = typed('t', 'き', 'ki');
    const { rerender } = render(<QuestionStage question={question} onAnswer={() => {}} fitViewport={false} onSkipReveal={onSkip} />);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onSkip).not.toHaveBeenCalled();
    expect(screen.queryByText('para continuar')).toBeNull();

    rerender(<QuestionStage question={question} onAnswer={() => {}} fitViewport={false} onSkipReveal={onSkip} disabled highlight={{ value: 'shi', isCorrect: false }} />);
    expect(screen.getByText('para continuar')).toBeDefined();
    fireEvent.keyDown(document.body, { key: 'Enter' });            // o mesmo Enter que enviou a resposta
    expect(onSkip).not.toHaveBeenCalled();
    clock.mockReturnValue(1000 + SKIP_REVEAL_GUARD_MS);
    fireEvent.keyDown(document.body, { key: 'Enter', repeat: true });
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('sem quem pule (duelo, Modo Tempo), não há dica nem atalho', () => {
    render(<QuestionStage question={typed('t', 'き', 'ki')} onAnswer={() => {}} fitViewport={false} disabled highlight={{ value: 'shi', isCorrect: false }} />);
    expect(screen.getByRole('status').textContent).toContain('ki');
    expect(screen.queryByText('para continuar')).toBeNull();
  });
});

describe('botão "Ouvir som" quando o som é a resposta', () => {
  it('só as questões de kana → leitura entregam a resposta pelo som', () => {
    expect(soundRevealsAnswer('char-choice-romaji')).toBe(true);
    expect(soundRevealsAnswer('char-type-romaji')).toBe(true);
    for (const kind of ['romaji-choice-char', 'audio-choice-romaji', 'word-choice-meaning', undefined] as const) expect(soundRevealsAnswer(kind)).toBe(false);
  });

  it('some onde vale tempo ou RP e continua no treino', () => {
    const { rerender } = render(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={() => {}} fitViewport={false} />);
    expect(screen.queryByText('Ouvir som')).toBeNull();
    rerender(<QuestionStage question={typed('t', 'き', 'ki')} onAnswer={() => {}} fitViewport={false} />);
    expect(screen.queryByText('Ouvir som')).toBeNull();
    rerender(<QuestionStage question={choice('q', 'う', 'u')} onAnswer={() => {}} fitViewport={false} studyAid />);
    expect(screen.getByText('Ouvir som')).toBeDefined();
  });

  it('continua quando o som não entrega nada (romaji → kana) e nas questões de áudio', () => {
    const reverse: ClientQuestion = { id: 'r', kind: 'romaji-choice-char', format: 'choice', type: 'romaji_to_char', prompt: 'ki', audioPrompt: 'き', options: ['か', 'き'] };
    const { rerender } = render(<QuestionStage question={reverse} onAnswer={() => {}} fitViewport={false} />);
    expect(screen.getByText('Ouvir som')).toBeDefined();
    rerender(<QuestionStage question={{ ...reverse, id: 's', kind: 'audio-choice-char', prompt: 'き' }} onAnswer={() => {}} fitViewport={false} />);
    expect(screen.getByRole('button', { name: 'Ouvir pronúncia' })).toBeDefined();
  });
});

describe('treino dos erros', () => {
  const questions = [choice('a', 'あ', 'a'), choice('b', 'う', 'u')];
  const prompt = () => screen.getByTestId('question-prompt').textContent ?? '';
  const pick = (name: string, wait: number) => { fireEvent.click(screen.getByRole('button', { name })); act(() => { vi.advanceTimersByTime(wait); }); };

  it('quem erra de novo revê a questão no fim da fila; acaba quando todas foram acertadas', () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    render(<ErrorPractice questions={questions} activityTitle="Quiz" journeyHref="/jornada" onRetry={onRetry} />);
    expect(prompt()).toContain('あ');
    expect(screen.getByLabelText('Questão 1 de 2')).toBeDefined();
    expect(screen.getByText('Ouvir som')).toBeDefined();           // no treino o som de apoio aparece

    pick('i', 1200);                                               // errou: あ vai para o fim
    expect(prompt()).toContain('う');
    expect(screen.getByLabelText('Questão 1 de 2')).toBeDefined();
    pick('u', 400);                                                // acertou: sai da fila
    expect(prompt()).toContain('あ');
    expect(screen.getByLabelText('Questão 2 de 2')).toBeDefined();
    pick('a', 400);

    expect(screen.getByRole('heading', { name: 'Erros revisados!' })).toBeDefined();
    expect(screen.getByText(/Você acertou as 2 questões que tinha errado\./)).toBeDefined();
    for (const link of screen.getAllByRole('link', { name: 'Voltar à jornada' })) expect(link.getAttribute('href')).toBe('/jornada');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar o exercício de novo' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('a mesma questão errada duas vezes seguidas volta limpa, e Enter pula o gabarito', () => {
    vi.useFakeTimers();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    render(<ErrorPractice questions={[typed('t', 'き', 'ki')]} activityTitle="Quiz" journeyHref="/jornada" onRetry={() => {}} />);
    const send = (text: string) => { fireEvent.change(screen.getByLabelText('Sua resposta'), { target: { value: text } }); fireEvent.submit(screen.getByLabelText('Sua resposta').closest('form')!); };

    send('shi');
    expect(screen.getByRole('status').textContent).toContain('ki');
    clock.mockReturnValue(SKIP_REVEAL_GUARD_MS + 1);
    act(() => { fireEvent.keyDown(document.body, { key: 'Enter' }); });
    expect(screen.queryByRole('status')).toBeNull();               // seguiu sem esperar os 2,2 s
    expect((screen.getByLabelText('Sua resposta') as HTMLInputElement).value).toBe('');

    send('ka');
    act(() => { vi.advanceTimersByTime(TYPED_REVEAL_MS + 50); });   // sem Enter, espera o tempo de leitura
    expect((screen.getByLabelText('Sua resposta') as HTMLInputElement).value).toBe('');
    send('ki');
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByText(/Você acertou a questão que tinha errado\./)).toBeDefined();
  });
});

describe('tela de falha', () => {
  const props = { activityTitle: 'Quiz', completion: null, feedback: [], questions: [], incorrect: 1, correct: 0, journeyHref: '/jornada', onRetry: () => {} };

  it('oferece o treino dos erros só quando há o que treinar', () => {
    const onPractice = vi.fn();
    const { rerender } = render(<ActivityFailure {...props} />);
    expect(screen.queryByRole('button', { name: 'Treinar meus erros' })).toBeNull();
    rerender(<ActivityFailure {...props} onPractice={onPractice} />);
    fireEvent.click(screen.getByRole('button', { name: 'Treinar meus erros' }));
    expect(onPractice).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeDefined();
  });
});
