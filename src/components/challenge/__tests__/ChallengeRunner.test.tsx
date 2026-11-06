import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChallengeRunner } from '../ChallengeRunner';
import { hashAnswer } from '@/lib/exercises/answers';
import { playSfx } from '@/lib/audio/sfx';

vi.mock('@/lib/audio/sfx', () => ({ playSfx: vi.fn() }));

const question=(id:string)=>({id,format:'choice',type:'char_to_romaji',prompt:'あ',options:['a','i'],acceptedHashes:[hashAnswer('a','choice')]});
const response=(data:unknown)=>new Response(JSON.stringify(data),{status:200});
const start=(attemptId:string)=>({attemptId,maxErrors:1,timeLimitMs:60000,remainingTimeMs:60000,firstQuestion:question(attemptId+'-1'),upcomingQuestions:[question(attemptId+'-2')]});

afterEach(()=>{vi.mocked(playSfx).mockClear();cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
describe('Tentar novamente in the timed game',()=>{
  it('starts a clean playable run without the old countdown submitting against the old attempt',async()=>{
    vi.useFakeTimers();
    let resolveRestart!:(response:Response)=>void;
    const restarting=new Promise<Response>(resolve=>{resolveRestart=resolve;});
    const fetch=vi.fn().mockResolvedValueOnce(response(start('first')))
      .mockResolvedValueOnce(response({isFinished:true,correctCount:0,incorrectCount:1,duration_ms:1000,personalBest:null,rankPosition:null}))
      .mockReturnValueOnce(restarting).mockReturnValue(new Promise(()=>{}));
    vi.stubGlobal('fetch',fetch);
    render(<ChallengeRunner challengeId="timed" challengeTitle="Modo Tempo" stageSlug="hiragana"/>);
    await act(async()=>{vi.advanceTimersByTime(0);});
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'i'}));});
    expect(screen.getByText('Errou — partida encerrada')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Tentar Novamente'}));
    expect(screen.getByText('Preparando a partida...')).toBeTruthy();
    await act(async()=>{vi.advanceTimersByTime(61000);});
    expect(fetch).toHaveBeenCalledTimes(3);
    await act(async()=>{resolveRestart(response(start('second')));});
    fireEvent.click(screen.getByRole('button',{name:'a'}));
    expect(screen.getByText('1 acertos')).toBeTruthy();
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toMatchObject({attemptId:'second',answers:[{questionId:'second-1',selectedOption:'a'}]});
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('toca o som de acerto a cada resposta certa e o de erro na errada, mesmo sem feedback na tela',async()=>{
    vi.useFakeTimers();
    const fetch=vi.fn().mockResolvedValueOnce(response(start('sfx'))).mockReturnValue(new Promise(()=>{}));
    vi.stubGlobal('fetch',fetch);
    render(<ChallengeRunner challengeId="timed" challengeTitle="Modo Tempo" stageSlug="hiragana"/>);
    await act(async()=>{vi.advanceTimersByTime(0);});
    expect(playSfx).not.toHaveBeenCalled();
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'a'}));});
    expect(playSfx).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'i'}));});
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
  });
});
