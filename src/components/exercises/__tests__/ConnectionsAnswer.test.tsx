import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuestionAnswer } from '../QuestionAnswer';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { hashAnswer, isAnswerCorrect } from '@/lib/exercises/answers';
import { CONNECTION_RULES_PREFIX, connectionPairKey, encodeConnections, type ConnectionPair } from '@/lib/exercises/connections';

const validPairs:ConnectionPair[]=[['a','ra'],['i','ri'],['u','ru'],['e','re'],['o','ro']];
const question:ClientQuestion={id:'connections',kind:'char-connections',format:'connections',type:'char_to_romaji',prompt:'Conexões',options:[],connections:{requiredPairs:4,
  tiles:[{id:'a',text:'あ',script:'kana'},{id:'i',text:'い',script:'kana'},{id:'u',text:'う',script:'kana'},{id:'e',text:'え',script:'kana'},{id:'o',text:'お',script:'kana'},
    {id:'ra',text:'a',script:'romaji'},{id:'ri',text:'i',script:'romaji'},{id:'ru',text:'u',script:'romaji'},{id:'re',text:'e',script:'romaji'},{id:'ro',text:'o',script:'romaji'},
    {id:'ki',text:'き',script:'kana'},{id:'ku',text:'く',script:'kana'}],pairHashes:validPairs.map(pair=>hashAnswer(connectionPairKey(pair)))}};
const pick=(script:'Hiragana'|'Romaji',text:string)=>fireEvent.click(within(screen.getByRole('group',{name:'Tabuleiro de conexões'})).getByRole('button',{name:`${script} ${text}`}));
afterEach(()=>{cleanup();vi.useRealTimers();});

describe('connections interaction',()=>{
  it('submits a competitive board once without client-side answer verifiers or correction',()=>{
    const answer=vi.fn(),incorrect=vi.fn();
    render(<QuestionAnswer question={{...question,connections:{...question.connections!,pairHashes:[]}}} serverOnly onAnswer={answer} onIncorrectAttempt={incorrect}/>);
    for(const [kana,romaji] of [['あ','i'],['い','a'],['う','u'],['え','e']]){pick('Hiragana',kana);pick('Romaji',romaji);}
    expect(answer).toHaveBeenCalledOnce();expect(incorrect).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('avaliação');
    expect(within(screen.getByRole('group')).getAllByRole('button').every(b=>(b as HTMLButtonElement).disabled)).toBe(true);
  });
  it('allows extra pieces, deselecting, removing a pair and clearing without shuffling',()=>{
    const answer=vi.fn();render(<QuestionAnswer question={question} onAnswer={answer}/>);
    const before=within(screen.getByRole('group')).getAllByRole('button').map(b=>b.textContent);
    pick('Hiragana','あ');pick('Hiragana','あ');
    expect(screen.queryAllByRole('button',{'pressed':true})).toHaveLength(0);
    pick('Hiragana','あ');pick('Romaji','a');
    fireEvent.click(screen.getByRole('button',{name:/Desfazer conexão 1/}));
    expect(screen.queryByRole('button',{name:/Desfazer conexão/})).toBeNull();
    pick('Hiragana','い');pick('Romaji','i');fireEvent.click(screen.getByRole('button',{name:'Limpar seleção'}));
    expect(within(screen.getByRole('group')).getAllByRole('button').map(b=>b.textContent)).toEqual(before);
    expect(answer).not.toHaveBeenCalled();
  });

  it('checks only after four pairs, highlights errors, retains correct matches and records one official failure',()=>{
    vi.useFakeTimers();const answer=vi.fn(),incorrect=vi.fn();render(<QuestionAnswer question={question} onAnswer={answer} onIncorrectAttempt={incorrect}/>);
    pick('Hiragana','あ');pick('Romaji','i');pick('Hiragana','い');pick('Romaji','a');
    pick('Hiragana','う');pick('Romaji','u');expect(incorrect).not.toHaveBeenCalled();
    pick('Hiragana','え');pick('Romaji','e');
    expect(incorrect).toHaveBeenCalledOnce();expect(answer).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('2 conexões incorretas');
    act(()=>vi.advanceTimersByTime(1800));
    expect(screen.getAllByRole('button',{name:/Desfazer conexão/})).toHaveLength(2);
    pick('Hiragana','あ');pick('Romaji','a');pick('Hiragana','い');pick('Romaji','i');
    expect(answer).toHaveBeenCalledOnce();expect(answer.mock.calls[0][0]).toBe(incorrect.mock.calls[0][0]);
    expect(isAnswerCorrect('connections',answer.mock.calls[0][0],[CONNECTION_RULES_PREFIX+JSON.stringify(question.connections)])).toBe(false);
    expect(incorrect).toHaveBeenCalledOnce();
  });

  it('accepts four alternative valid pairs and leaves the fifth and distractors untouched',()=>{
    const answer=vi.fn();render(<QuestionAnswer question={question} onAnswer={answer}/>);
    for(const [kana,romaji] of [['い','i'],['う','u'],['え','e'],['お','o']]){pick('Hiragana',kana);pick('Romaji',romaji);}
    expect(answer).toHaveBeenCalledWith(encodeConnections(validPairs.slice(1)));
    expect(screen.getByRole('status').textContent).toContain('Tudo certo');
  });

  it('cancels retry timers when unmounted and respects disabled state',()=>{
    const answer=vi.fn();const {rerender}=render(<QuestionAnswer question={question} onAnswer={answer} disabled/>);
    expect(within(screen.getByRole('group')).getAllByRole('button').every(b=>(b as HTMLButtonElement).disabled)).toBe(true);
    rerender(<QuestionAnswer question={question} onAnswer={answer}/>);pick('Hiragana','あ');pick('Romaji','a');
    expect(answer).not.toHaveBeenCalled();
  });
});
