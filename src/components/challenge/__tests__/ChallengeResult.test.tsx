import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChallengeResult, accuracyPercent, formatPlayTime, secondsPerCorrect } from '../ChallengeResult';
import type { ChallengeFinishedResult } from '../useChallengeRun';

afterEach(cleanup);
const base: ChallengeFinishedResult = { timedOut: true, correctCount: 12, incorrectCount: 0, duration_ms: 60000, personalBest: { correct_answers: 12, duration_ms: 60000 }, previousBest: { correct_answers: 9, duration_ms: 60000 }, isNewRecord: true, rankPosition: 3 };
const show = (result: Partial<ChallengeFinishedResult>, retry = vi.fn()) => { render(<ChallengeResult result={{ ...base, ...result }} challengeTitle="Modo Tempo" timeLimitMs={60000} exitHref="/stage/x" leaderboardHref="/leaderboard?challenge=t" onRetry={retry}/>); return retry; };

describe('helpers', () => {
  it('formata tempo, ritmo e precisão', () => {
    expect(formatPlayTime(42000)).toBe('42s');
    expect(formatPlayTime(65000)).toBe('1m 05s');
    expect(secondsPerCorrect(10, 25000)).toBe(2.5);
    expect(secondsPerCorrect(0, 25000)).toBeNull();
    expect(accuracyPercent(9, 1)).toBe(90);
    expect(accuracyPercent(0, 0)).toBe(0);
  });
});

describe('ChallengeResult', () => {
  it('tempo esgotado com recorde mostra dados, posição e botão de jogar de novo', () => {
    const retry = show({});
    expect(screen.getByText('Tempo esgotado!')).toBeTruthy();
    expect(screen.getByText('Novo recorde pessoal!')).toBeTruthy();
    expect(screen.getByText('#3')).toBeTruthy();
    expect(screen.getByText('5,0')).toBeTruthy();
    expect(screen.getByText('100')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Jogar novamente' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ranking' }).getAttribute('href')).toBe('/leaderboard?challenge=t');
  });
  it('erro encerra a partida e diz quantos acertos faltaram para o recorde', () => {
    show({ timedOut: false, correctCount: 4, incorrectCount: 1, duration_ms: 20000, isNewRecord: false, rankPosition: null });
    expect(screen.getByText('Partida encerrada!')).toBeTruthy();
    expect(screen.getByText('Faltaram 5 acertos para o seu recorde.')).toBeTruthy();
    expect(screen.getByText('Ainda fora do ranking')).toBeTruthy();
    expect(screen.getByText('80')).toBeTruthy();
  });
});
