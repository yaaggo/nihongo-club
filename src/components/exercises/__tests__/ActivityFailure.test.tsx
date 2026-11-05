import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ActivityFailure, type ExerciseFeedback } from '../ActivityFailure';
import type { ActivityCompletion } from '@/lib/journey/completion';
import type { ClientQuestion } from '@/lib/exercises/generator';

afterEach(cleanup);
const receipt: ActivityCompletion = { moduleTitle:'Vogais',stageTitle:'Hiragana',character:'あ',stepKey:'questions',awardedRp:0,moduleBonusRp:0,nextHref:'/next',journeyHref:'/journey',steps:[
  {key:'learn',title:'Introdução',reward:5,wasCompleted:true,completed:true},
  {key:'questions',title:'Quiz',reward:15,wasCompleted:false,completed:false},
  {key:'writing',title:'Escrita',reward:20,wasCompleted:false,completed:false},
] };
const feedback: ExerciseFeedback[] = [
  {questionId:'a',prompt:'あ',selected:'i',correct:'a',isCorrect:false},
  {questionId:'b',prompt:'い',selected:'i',correct:'i',isCorrect:true},
  {questionId:'c',prompt:'Conexões',selected:'[["k","wrong"]]',correct:'[["k","right"]]',isCorrect:false},
];
const questions: ClientQuestion[] = [
  {id:'a',format:'choice',prompt:'あ',type:'char_to_romaji',options:[]},
  {id:'b',format:'choice',prompt:'い',type:'char_to_romaji',options:[]},
  {id:'c',format:'connections',prompt:'Conexões',type:'char_to_romaji',options:[],connections:{requiredPairs:2,pairHashes:[],tiles:[{id:'k',text:'あ',script:'kana'},{id:'wrong',text:'i',script:'romaji'},{id:'right',text:'a',script:'romaji'}]}},
];
describe('Activity failure', () => {
  it('shows official mistakes and unchanged progress, resolves connection tiles and retries', () => {
    const retry = vi.fn();
    render(<ActivityFailure activityTitle="Quiz" completion={receipt} feedback={feedback} questions={questions} incorrect={2} correct={1} journeyHref="/journey" onRetry={retry}/>);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
    expect(screen.getByText('Nenhuma etapa avançou nesta tentativa.')).toBeDefined();
    expect(screen.getByText('0 / 15 RP nesta tentativa')).toBeDefined();
    const history = screen.getByRole('list', {name:'Questões respondidas incorretamente'});
    expect(within(history).getAllByRole('listitem')).toHaveLength(2);
    expect(within(history).getByText('あ ↔ i')).toBeDefined();
    expect(within(history).getByText('あ ↔ a')).toBeDefined();
    fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'})); expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole('link',{name:'Voltar à jornada'}).getAttribute('href')).toBe('/journey');
  });
  it('preserves earlier progress and rewards on an unsuccessful replay', () => {
    const steps = receipt.steps.map(s => s.key === 'questions' ? {...s,wasCompleted:true,completed:true} : s);
    render(<ActivityFailure activityTitle="Quiz" completion={{...receipt,steps}} feedback={feedback} questions={questions} incorrect={2} correct={1} journeyHref="/journey" onRetry={() => {}}/>);
    expect(screen.getByText('Seu progresso anterior continua salvo.')).toBeDefined();
    expect(screen.getByText('Recompensas anteriores preservadas')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');
  });
});
