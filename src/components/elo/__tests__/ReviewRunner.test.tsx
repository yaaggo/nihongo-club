import { cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import { ReviewRunner } from '../ReviewRunner';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('review test flow',()=>{
  it('submits answers only, then switches a failed short test to full recovery and shows the restored RP',async()=>{
    let starts=0,finishes=0;
    const questions=Array.from({length:3},(_,i)=>({id:`q${i}`,format:'choice',prompt:`Pergunta ${i+1}`,options:['a','i'],type:'char_to_romaji'}));
    const fetchMock=vi.fn(async(url:string,_options?:RequestInit)=>{
      if(_options?.method!=='POST')throw new Error('Expected POST');
      if(url.endsWith('/start')){starts++;return{ok:true,json:async()=>({attemptId:`attempt-${starts}`,mode:starts===1?'short':'full',questions})};}
      finishes++;return{ok:true,json:async()=>({mode:finishes===1?'short':'full',passed:finishes>1,correct_answers:finishes===1?1:3,total:3,restored_rp:finishes===1?0:55})};
    });
    vi.stubGlobal('fetch',fetchMock);
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    await screen.findByText('Pergunta 1');
    for(let i=0;i<3;i++)fireEvent.click(screen.getByRole('button',{name:/^a$/}));
    await screen.findByText('Vamos reforçar esse conteúdo.');
    const call=fetchMock.mock.calls.find(([url])=>url==='/api/reviews/finish');
    expect(call).toBeDefined();
    const sent=JSON.parse(String(call?.[1]?.body));
    expect(Object.keys(sent).sort()).toEqual(['answers','attemptId']);
    expect(sent.answers).toHaveLength(3);
    expect(screen.getByText(/55 RP/)).toBeDefined();
    fireEvent.click(screen.getByRole('button',{name:'Fazer teste completo'}));
    await waitFor(()=>expect(starts).toBe(2));
    await screen.findByText('Pergunta 1');
    for(let i=0;i<3;i++)fireEvent.click(screen.getByRole('button',{name:/^a$/}));
    await screen.findByText('Conteúdo em dia!');
    expect(screen.getByText(/55 RP recuperados/)).toBeDefined();
    expect(screen.getByRole('link',{name:'Ver meu Elo'}).getAttribute('href')).toBe('/elo');
  });
});
